import java.time.*;
public class Hora {
    static final ZoneId Z = ZoneId.of("America/Santiago");
    static String u(ZonedDateTime d) { return d.toInstant().toString().substring(0, 16) + "Z"; }
    public static void main(String[] a) {
        ZonedDateTime d = LocalDateTime.of(2027, 4, 3, 23, 30).atZone(Z);
        System.out.printf("{\"quien\":\"Java, java.time\",\"repetida\":\"%s\",\"segunda\":\"%s\",\"inexistente\":\"%s\",\"hora\":\"%s\",\"dia\":\"%s\"}%n", u(d), u(d.withLaterOffsetAtOverlap()), u(LocalDateTime.of(2027, 9, 5, 0, 30).atZone(Z)), u(d.plusHours(1)), u(LocalDateTime.of(2027, 4, 3, 12, 0).atZone(Z).plusDays(1)));
    }
}
