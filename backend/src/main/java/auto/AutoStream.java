package auto;

import org.springframework.boot.*;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.context.annotation.Bean;
import org.springframework.core.env.Environment;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

@SpringBootApplication
public class AutoStream {
    public static void main(String[] args) { SpringApplication.run(AutoStream.class,args); }

    @Bean BCryptPasswordEncoder encoder(){ return new BCryptPasswordEncoder(12); }

    @Bean ApplicationRunner setup(JdbcTemplate db, Environment env, BCryptPasswordEncoder encoder){
        return args -> {
            String password = env.getRequiredProperty("ADMIN_PASSWORD");
            if(password.length()<12) throw new IllegalStateException("Use a longer admin password");
            db.update("insert into member(name,email,hash,admin) values('Admin',?,?,true) on conflict(email) do nothing",
                "admin@autostream.local",encoder.encode(password));
            if(env.getProperty("DEMO","false").equals("true") && db.queryForObject("select count(*) from item",Integer.class)==0){
                int car=db.queryForObject("insert into item(kind,title,details,live,image) values('Car','Apex GT · 2025','Demo model • Petrol • 1.2 L • Manual • 5 seats',true,'/hero.png') returning id",Integer.class);
                db.update("insert into item(kind,car,title,details,price,stock,live) values('Part',?,'Cabin air filter','Demo inventory • AP-102',650,8,true)",car);
            }
        };
    }
}
