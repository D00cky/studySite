package br.dev.studysite.common;

import java.time.ZoneId;

/** Validação de fuso horário recebido do cliente. */
public final class TimeZones {

    private TimeZones() {
    }

    /** Só nomes IANA: offsets como "+03:00" têm o sinal invertido no PostgreSQL. */
    public static ZoneId requireIana(String tz) {
        if (!"UTC".equals(tz) && !ZoneId.getAvailableZoneIds().contains(tz)) {
            throw ApiException.badRequest("Fuso horário desconhecido: " + tz);
        }
        return ZoneId.of(tz);
    }
}
