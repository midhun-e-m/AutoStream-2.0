package auto;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.*;
import org.springframework.web.bind.annotation.*;

@RestController
class Specs {
    record Field(String key,String label,String unit,String group,String type,String scope){}
    static final List<String> fuels=List.of("Petrol","Diesel","Hybrid","Plug-in hybrid","Electric","CNG","LPG");
    static final List<Field> fields=new ArrayList<>();
    static {
        add("Powertrain","all","fuel:Fuel type:choice","body:Body style","transmission:Transmission","drive:Drivetrain",
            "power:Maximum power:kW","torque:Peak torque:Nm","speed:Top speed:km/h","acceleration:0–100 km/h:s");
        add("Powertrain","engine","engine:Engine type","displacement:Engine displacement:cc","cylinders:Cylinders:count",
            "mileage:Mileage:km/l","tank:Fuel tank:L");
        add("Powertrain","gas","gasMileage:Gas mileage:km/kg");
        add("Motor and battery","electric","motor:Motor type","battery:Battery capacity:kWh","range:Electric range:km",
            "consumption:Energy consumption:kWh/100 km","acCharge:AC charging (kW, % range, time)","dcCharge:DC charging (kW, % range, time)");
        add("Powertrain","all","cycle:Efficiency test cycle");
        add("Dimensions and capacity","all","seats:Seats:count","boot:Boot space:L","length:Length:mm","width:Width:mm",
            "height:Height:mm","wheelbase:Wheelbase:mm","clearance:Ground clearance:mm","weight:Kerb weight:kg");
        add("Chassis and safety","all","tyres:Tyre size","frontBrake:Front brakes","rearBrake:Rear brakes",
            "frontSuspension:Front suspension","rearSuspension:Rear suspension","airbags:Airbags:count","safety:Safety features");
    }
    static void add(String group,String scope,String... entries){
        for(String entry:entries){
            String[] parts=entry.split(":");
            String unit=parts.length==3?parts[2]:"";
            String type=switch(unit){case "" -> "text"; case "choice","count" -> unit; default -> "number";};
            fields.add(new Field(parts[0],parts[1],type.equals("number")?unit:"",group,type,scope));
        }
    }
    @GetMapping("/api/spec-fields")
    public Object schema(){return Map.of("fuels",fuels,"fields",fields);}

    static String encode(Map<String,String> data, Map<String,String> suggestions){
        Map<String,String> values=new LinkedHashMap<>();
        for(Field f:fields){
            String value=data.getOrDefault(f.key(),"").strip();
            boolean manual=!value.isEmpty();
            if(!manual) value=Objects.toString(suggestions.get(f.key()),"").strip();
            if(value.isEmpty()) continue;
            String fuel=values.getOrDefault("fuel","");
            if(!fuel.isEmpty() && switch(f.scope()){
                case "electric" -> !fuel.contains("ybrid") && !fuel.equals("Electric");
                case "engine" -> fuel.equals("Electric");
                case "gas" -> !fuel.equals("CNG") && !fuel.equals("LPG");
                default -> false;
            }) continue;
            boolean valid=switch(f.type()){
                case "choice" -> fuels.contains(value);
                case "number" -> value.matches("[0-9]{1,7}([.][0-9]{1,4})?") && Double.parseDouble(value)>0;
                case "count" -> value.matches("[0-9]{1,3}") && (f.key().equals("airbags") || Integer.parseInt(value)>0);
                default -> value.length()<=180;
            };
            if(valid) values.put(f.key(),value);
            else if(manual) throw new Api.Failure(400,"Check "+f.label());
        }
        return new ObjectMapper().valueToTree(values).toString();
    }
    static String notes(Map<String,String> d,String specs){
        if(specs.equals("{}")) return Api.field(d,"details",6000);
        String notes=d.getOrDefault("details","").strip();
        Api.check(notes.length()<=6000,"Shorten details");
        return notes;
    }
}
