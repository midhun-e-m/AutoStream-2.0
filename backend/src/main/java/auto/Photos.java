package auto;

import java.awt.*;
import java.nio.file.*;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import java.awt.image.BufferedImage;
import java.io.*;
import java.util.*;
import java.util.List;
import javax.imageio.*;
import javax.imageio.stream.MemoryCacheImageInputStream;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.multipart.MultipartFile;

final class Photos {
    static final String IDS="(select string_agg(p.id::text,',' order by p.position) from photo p where p.item_id=i.id) as photos";

    private static final Path directory=Path.of("uploads","photos").toAbsolutePath();
    static Path path(UUID key){return directory.resolve(key+".jpg");}

    private static void cleanup(UUID key, int when){
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization(){
            public void afterCompletion(int status){
                if(status!=when)return;
                try{Files.deleteIfExists(path(key));}
                catch(IOException e){System.getLogger("Photos").log(System.Logger.Level.WARNING,"Photo cleanup failed for "+key,e);}
            }
        });
    }

    static void remove(JdbcTemplate db,int item,int id){
        UUID key=db.queryForObject("delete from photo where item_id=? and id=? returning file_key",UUID.class,item,id);
        cleanup(key,TransactionSynchronization.STATUS_COMMITTED);
    }

    private static UUID store(byte[] bytes){
        UUID key=UUID.randomUUID();
        try{
            Files.createDirectories(directory);
            Files.createFile(path(key));
            cleanup(key,TransactionSynchronization.STATUS_ROLLED_BACK);
            Files.write(path(key),bytes);
            return key;
        }catch(IOException e){throw new Api.Failure(500,"Could not save photo. Check upload storage.");}
    }

    static byte[] normalize(MultipartFile file){
        Api.check(!file.isEmpty() && file.getSize()<=8*1024*1024,"Each photo must be at most 8 MB");
        try(var stream=file.getInputStream(); var input=new MemoryCacheImageInputStream(stream)){
            var readers=ImageIO.getImageReaders(input);
            Api.check(readers.hasNext(),"Choose a valid JPEG or PNG");
            var reader=readers.next();
            try{
                Api.check(Set.of("jpeg","png").contains(reader.getFormatName().toLowerCase(Locale.ROOT)),"Only JPEG and PNG are supported");
                reader.setInput(input,true,true);
                int w=reader.getWidth(0),h=reader.getHeight(0);
                Api.check(w>0 && h>0 && w<=16000 && h<=16000 && (long)w*h<=32000000,"Maximum photo size is 32 megapixels and 16000 pixels per side");
                int step=Math.max(1,Math.max(w,h)/2048);
                var params=reader.getDefaultReadParam();
                params.setSourceSubsampling(step,step,0,0);
                var original=reader.read(0,params);
                double ratio=Math.min(1,2048.0/Math.max(w,h));
                var image=new BufferedImage(Math.max(1,(int)(w*ratio)),Math.max(1,(int)(h*ratio)),BufferedImage.TYPE_INT_RGB);
                var graphics=image.createGraphics();
                try{
                    graphics.setRenderingHint(RenderingHints.KEY_INTERPOLATION,RenderingHints.VALUE_INTERPOLATION_BICUBIC);
                    graphics.drawImage(original,0,0,image.getWidth(),image.getHeight(),Color.WHITE,null);
                }finally{graphics.dispose(); original.flush();}
                var out=new ByteArrayOutputStream();
                ImageIO.write(image,"jpeg",out);
                return out.toByteArray();
            }finally{reader.dispose();}
        }catch(IOException | IllegalArgumentException e){throw new Api.Failure(400,"Cannot decode photo. Choose a valid JPEG or PNG.");}
    }

    static void save(JdbcTemplate db,int id,Map<String,String> fields,List<MultipartFile> files){
        if(!fields.containsKey("photoOrder")) return;
        Api.check(!db.queryForList("select id from item where id=? and kind in ('Car','Part') for update",id).isEmpty(),"Item unavailable");
        var existing=db.queryForList("select id from photo where item_id=? order by position",Integer.class,id);
        String before=String.join(",",existing.stream().map(Object::toString).toList());
        Api.check(before.equals(fields.getOrDefault("previousPhotos","")),"Gallery changed. Reload before editing.");
        String order=fields.get("photoOrder");
        String[] entries=order.isEmpty()?new String[0]:order.split(",",-1);
        Api.check(entries.length<=10,"Maximum 10 photos");
        var unused=new HashSet<>(existing);
        int index=0;
        for(int pos=0;pos<entries.length;pos++){
            String token=entries[pos];
            if(token.equals("new")){
                Api.check(files!=null && index<files.size(),"Missing photo");
                db.update("insert into photo(item_id,position,file_key) values(?,?,?)",id,pos,store(normalize(files.get(index++))));
            }else{
                Api.check(token.matches("[0-9]{1,9}") && unused.remove(Integer.valueOf(token)),"Invalid photo");
                db.update("update photo set position=? where item_id=? and id=?",pos,id,Integer.valueOf(token));
            }
        }
        Api.check(files==null || index==files.size(),"Unexpected photo");
        for(int old:unused)remove(db,id,old);
    }
}
