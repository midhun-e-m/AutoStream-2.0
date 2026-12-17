package auto;

import jakarta.servlet.http.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.http.*;
import org.springframework.core.io.FileSystemResource;
import org.springframework.transaction.annotation.Transactional;
import java.nio.file.*;
import java.util.*;
import java.io.*;

@RestController
@RequestMapping("/api")
public class Api {
    final JdbcTemplate db;
    final BCryptPasswordEncoder passwords;
    final Importer importer;
    final Path uploads=Path.of("uploads").toAbsolutePath();

    Api(JdbcTemplate db, BCryptPasswordEncoder passwords, Importer importer){
        this.db=db; this.passwords=passwords; this.importer=importer;
    }

    record User(int id,String name,boolean admin){}
    record Problem(int status,String message){}
    static class Failure extends RuntimeException {
        final int status;
        Failure(int status,String message){super(message);this.status=status;}
    }
    static void check(boolean ok,String message){if(!ok) throw new Failure(400,message);}
    @ExceptionHandler(Failure.class)
    ResponseEntity<?> error(Failure e){return ResponseEntity.status(e.status).body(new Problem(e.status,e.getMessage()));}

    static String field(Map<String,String> data,String key,int max){
        String value=Objects.toString(data.get(key),"").strip();
        check(!value.isEmpty() && value.length()<=max,"Check "+key+" (maximum "+max+" characters)");
        return value;
    }
    static int number(Map<String,String> data,String key){
        String value=field(data,key,9);
        check(value.matches("[0-9]+"),"Invalid "+key);
        return Integer.parseInt(value);
    }
    User user(HttpSession session){
        User u=(User)session.getAttribute("user");
        if(u==null) throw new Failure(401,"Sign in first");
        return u;
    }
    void admin(HttpSession s){if(!user(s).admin()) throw new Failure(403,"Admin access required");}
    @GetMapping("/me") Object me(HttpSession s){return s.getAttribute("user");}

    @PostMapping("/register")
    void register(@RequestBody Map<String,String> data){
        String email=field(data,"email",180).toLowerCase(Locale.ROOT);
        String pass=field(data,"password",72);
        check(email.matches("[^@ ]+@[^@ ]+[.][^@ ]+"),"Check email");
        check(pass.length()>=10 && pass.getBytes(java.nio.charset.StandardCharsets.UTF_8).length<=72,"Use at least 10 characters and at most 72 bytes");
        check(db.update("insert into member(name,email,hash) values(?,?,?) on conflict do nothing",
            field(data,"name",55),email,passwords.encode(pass))==1,"Email already registered");
    }
    @PostMapping("/login")
    User login(@RequestBody Map<String,String> data,HttpServletRequest request){
        var rows=db.queryForList("select * from member where email=?",field(data,"email",180).toLowerCase(Locale.ROOT));
        String pass=field(data,"password",72);
        if(rows.isEmpty() || !passwords.matches(pass,(String)rows.getFirst().get("hash"))) throw new Failure(401,"Invalid credentials");
        var row=rows.getFirst();
        User u=new User((int)row.get("id"),(String)row.get("name"),(boolean)row.get("admin"));
        request.getSession().invalidate();
        request.getSession(true).setAttribute("user",u);
        return u;
    }
    @PostMapping("/logout") void logout(HttpSession s){s.invalidate();}

    @GetMapping("/items")
    Object items(){
        return db.queryForList("""
            select i.id,%s,(select string_agg(vehicle::text,',') from fitment where part=i.id) as fits,specs,make,model,variant,model_year,kind,car,title,details,price,stock,source,image,parent,created,m.name
            from item i left join member m on m.id=i.author where live order by i.id desc
            """.formatted(Photos.IDS));
    }
    @GetMapping("/drafts") Object drafts(HttpSession s){
        admin(s);
        return db.queryForList("select i.*,"+Photos.IDS+" from item i where not live order by i.id desc");
    }
    void car(int id){
        check(Boolean.TRUE.equals(db.queryForObject("select exists(select from item where id=? and live and kind='Car')",Boolean.class,id)),"Choose a published car");
    }
    record Identity(String title,String make,String model,String variant,Integer year){}
    Identity identity(String kind,Map<String,String> d){
        if(kind.equals("Part")) return new Identity(field(d,"title",140),null,null,null,null);
        String make=field(d,"make",50), model=field(d,"model",60), variant=field(d,"variant",80);
        int year=number(d,"model_year");
        check(year>=1886 && year<=java.time.Year.now().getValue()+2,"Invalid model year");
        return new Identity(make+" "+model+" · "+variant+" · "+year,make,model,variant,year);
    }

    @Transactional
    @PostMapping("/imports")
    public int imports(HttpSession s,@RequestParam Map<String,String> d,
                       @RequestParam(required=false) MultipartFile file){
        admin(s);
        String kind=field(d,"kind",10);
        check(Set.of("Car","Part").contains(kind),"Invalid type");
        boolean part=kind.equals("Part");
        String target=d.getOrDefault("target","").strip();
        check(target.length()<=200,"Shorten search");
        if(part){
            int id=number(d,"car");
            car(id);
            target=db.queryForObject("select title || ' ' || specs from item where id=?",String.class,id)+" "+target;
        }
        String url=d.getOrDefault("source","").strip();
        check((file!=null && !file.isEmpty())==url.isEmpty(),"Choose one web page or file");
        var batch=importer.extract(url,file,kind,target,d.getOrDefault("pages","").strip());
        for(var row:batch.rows()){
            Identity info=part?identity(kind,row):new Identity(row.getOrDefault("model","Review configuration"),row.get("make"),row.get("model"),row.get("variant"),row.getOrDefault("model_year","").matches("[0-9]{4}")?Integer.valueOf(row.get("model_year")):null);
            String specs=part?"{}":Specs.encode(Map.of(),row);
            db.update("insert into item(specs,kind,car,title,details,source,evidence,author,make,model,variant,model_year) values(?,?,?,?,?,?,?,?,?,?,?,?)",
                specs,kind,part?number(d,"car"):null,info.title(),row.getOrDefault("details",""),url,batch.evidence(),user(s).id(),info.make(),info.model(),info.variant(),info.year());
        }
        return batch.rows().size();
    }

    @GetMapping(value="/photos/{id}",produces="image/jpeg")
    FileSystemResource photo(@PathVariable int id,HttpSession s){
        boolean privileged=s.getAttribute("user") instanceof User u && u.admin();
        var rows=db.queryForList("select p.file_key from photo p join item i on p.item_id=i.id where p.id=? and (i.live or ?)",UUID.class,id,privileged);
        if(rows.isEmpty())throw new Failure(404,"Photo unavailable");
        return new FileSystemResource(Photos.path(rows.getFirst()));
    }

    @Transactional
    @PostMapping(value="/gallery/{id}",consumes="multipart/form-data")
    public void gallery(HttpSession s,@PathVariable int id,@RequestParam Map<String,String> d,
                        @RequestParam(name="photos",required=false) List<MultipartFile> files){
        admin(s);
        Photos.save(db,id,d,files);
    }

    @Transactional
    @PostMapping(value="/drafts",consumes="multipart/form-data")
    public void draftPhotos(HttpSession s,@RequestParam Map<String,String> d,
                            @RequestParam(name="photos",required=false) List<MultipartFile> files){
        int id=draft(s,d);
        Photos.save(db,id,d,files);
    }

    @Transactional
    @PostMapping(value="/publish/{id}",consumes="multipart/form-data")
    public void publishPhotos(HttpSession s,@PathVariable int id,@RequestParam Map<String,String> d,
                              @RequestParam(name="photos",required=false) List<MultipartFile> files){
        publish(s,id,d);
        Photos.save(db,id,d,files);
    }

    @PostMapping(value="/drafts",consumes="application/json")
    int draft(HttpSession s,@RequestBody Map<String,String> d){
        admin(s);
        String kind=field(d,"kind",10);
        Identity info=identity(kind,d);
        String title=info.title();
        check(Set.of("Car","Part").contains(kind),"Invalid type");
        Integer vehicle=null;
        if(kind.equals("Part")){vehicle=number(d,"car"); car(vehicle);}
        String url=d.getOrDefault("source","").strip();
        var result=url.isEmpty()?new Importer.Result("","",Map.of()):importer.retrieve(url,kind,title,vehicle==null?"":db.queryForObject("select title from item where id=?",String.class,vehicle));
        String specs=kind.equals("Car")?Specs.encode(d,result.suggestions()):"{}";
        String notes=url.isEmpty()?Specs.notes(d,specs):result.details();
        return db.queryForObject("insert into item(specs,kind,car,title,details,source,evidence,author,make,model,variant,model_year) values(?,?,?,?,?,?,?,?,?,?,?,?) returning id",Integer.class,specs,kind,vehicle,title,notes,url,result.evidence(),user(s).id(),info.make(),info.model(),info.variant(),info.year());
    }
    @Transactional
    @PostMapping(value="/publish/{id}",consumes="application/json")
    public void publish(HttpSession s,@PathVariable int id,@RequestBody Map<String,String> d){
        admin(s);
        var kinds=db.queryForList("select kind from item where id=? and not live",String.class,id);
        check(!kinds.isEmpty(),"Draft unavailable");
        Identity info=identity(kinds.getFirst(),d);
        String specs=kinds.getFirst().equals("Car")?Specs.encode(d,Map.of()):"{}";
        String price=d.getOrDefault("price","0"),image=d.getOrDefault("image","").strip();
        check(price.matches("[0-9]{1,8}([.][0-9]{1,2})?"),"Invalid price");
        check(image.isEmpty() || image.matches("https://[a-zA-Z0-9.-]+/[^ ]{1,1500}"),"Use an HTTPS image URL");
        int stock=d.containsKey("stock")?number(d,"stock"):0;
        check(db.update("""
            update item set specs=?,make=?,model=?,variant=?,model_year=?,title=?,details=?,image=?,price=?,stock=?,live=true
            where id=? and not live and (kind='Car' or (kind='Part' and ?>0))
            """,specs,info.make(),info.model(),info.variant(),info.year(),info.title(),Specs.notes(d,specs),image,new java.math.BigDecimal(price),stock,id,new java.math.BigDecimal(price))==1,"Check draft and price");
        if(kinds.getFirst().equals("Part")){
            db.update("insert into fitment select id,car from item where id=?",id);
            for(String key:d.keySet()){
                if(!key.startsWith("fit_")) continue;
                int vehicle=number(d,key);
                car(vehicle);
                db.update("insert into fitment values(?,?) on conflict do nothing",id,vehicle);
            }
        }
    }
    @Transactional
    @PostMapping("/reject/{id}") public void reject(HttpSession s,@PathVariable int id){
        admin(s);
        if(db.queryForList("select id from item where id=? and not live for update",id).isEmpty()) return;
        for(int photo:db.queryForList("select id from photo where item_id=?",Integer.class,id)) Photos.remove(db,id,photo);
        db.update("delete from item where id=? and not live",id);
    }
    @PostMapping("/stock/{id}") void stock(HttpSession s,@PathVariable int id,@RequestBody Map<String,String> d){
        admin(s);
        db.update("update item set stock=stock+? where id=? and live and kind='Part'",number(d,"qty"),id);
    }
    @PostMapping("/discussion")
    void post(HttpSession s,@RequestBody Map<String,String> d){
        User u=user(s);
        int vehicle=number(d,"car"); car(vehicle);
        Integer parent=null;
        if(d.containsKey("parent")){
            parent=number(d,"parent");
            check(db.queryForObject("select count(*) from item where id=? and live and car=? and kind in ('Topic','Guide')",Integer.class,parent,vehicle)==1,"Invalid discussion");
        }
        db.update("insert into item(kind,car,title,details,author,parent,live) values(?,?,?,?,?,?,true)",
            parent==null?"Topic":"Reply",vehicle,parent==null?field(d,"title",140):"",field(d,"details",4000),u.id(),parent);
    }
    @PostMapping("/guides")
    void upload(HttpSession s,@RequestParam Map<String,String> d,@RequestParam MultipartFile file)throws IOException{
        User u=user(s);
        int vehicle=number(d,"car"); car(vehicle);
        String title=field(d,"title",140), details=field(d,"details",4000);
        try(var stream=file.getInputStream()){
            byte[] header=stream.readNBytes(12);
            check(header.length==12 && new String(header,4,4,java.nio.charset.StandardCharsets.US_ASCII).equals("ftyp")
                && "video/mp4".equals(file.getContentType()),"Choose an MP4 video");
        }
        Files.createDirectories(uploads);
        String key=UUID.randomUUID()+".mp4";
        Path path=uploads.resolve(key);
        try{
            file.transferTo(path);
            db.update("insert into item(kind,car,title,details,author,media,live) values('Guide',?,?,?,?,?,true)",vehicle,title,details,u.id(),key);
        }catch(Exception e){Files.deleteIfExists(path); throw e;}
    }
    @GetMapping(value="/video/{id}",produces="video/mp4")
    FileSystemResource stream(@PathVariable int id){
        var keys=db.queryForList("select media from item where id=? and live and kind='Guide'",String.class,id);
        if(keys.isEmpty()) throw new Failure(404,"Missing guide");
        return new FileSystemResource(uploads.resolve(keys.getFirst()));
    }

    @GetMapping("/cart")
    Object cart(HttpSession s){
        return db.queryForList("select part,qty,title,price,stock from cart join item on id=part where buyer=? order by part",user(s).id());
    }
    @PostMapping("/cart/{id}")
    void change(HttpSession s,@PathVariable int id,@RequestBody Map<String,String> d){
        int buyer=user(s).id(), qty=number(d,"qty");
        if(qty==0){db.update("delete from cart where part=? and buyer=?",id,buyer);return;}
        check(qty<=99 && db.update("""
            insert into cart(buyer,part,qty) select ?,id,? from item where id=? and kind='Part' and live and stock>=?
            on conflict(buyer,part) do update set qty=excluded.qty
            """,buyer,qty,id,qty)==1,"Insufficient stock or quantity over 99");
    }
    @Transactional
    @PostMapping("/checkout")
    public void checkout(HttpSession s,@RequestBody Map<String,String> d){
        int buyer=user(s).id();
        String address=field(d,"address",500);
        var rows=db.queryForList("select * from cart where buyer=? order by part for update",buyer);
        check(!rows.isEmpty(),"Cart is empty");
        for(var row:rows){
            int part=(int)row.get("part"),qty=(int)row.get("qty");
            check(db.update("update item set stock=stock-? where id=? and stock>=? and live",qty,part,qty)==1,"Stock changed. Update your cart.");
            db.update("insert into booking(buyer,part,qty,total,address) select ?,id,?,price*?,? from item where id=?",buyer,qty,qty,address,part);
            db.update("delete from cart where buyer=? and part=?",buyer,part);
        }
    }
    @GetMapping("/orders")
    Object orders(HttpSession s){
        User u=user(s);
        return db.queryForList("select b.*,title,m.name from booking b join item i on i.id=b.part join member m on m.id=buyer where ? or buyer=? order by b.id desc",u.admin(),u.id());
    }
    @PostMapping("/orders/{id}")
    void advance(HttpSession s,@PathVariable int id,@RequestBody Map<String,String> data){
        admin(s);
        check(db.update("""
            update booking set status=case status when 'Confirmed' then 'Packed' when 'Packed' then 'Shipped' else 'Delivered' end
            where id=? and status=? and status!='Delivered'
            """,id,field(data,"status",20))==1,"Order has changed");
    }
}
