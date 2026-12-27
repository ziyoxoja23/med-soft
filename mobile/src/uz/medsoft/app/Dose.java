package uz.medsoft.app;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Bitta ukol va jadval ustidagi hisob-kitob. Android'ga bog'liq emas, shuning uchun kompyuterda sinaladi. */
final class Dose {
    /** Bundan eski ukol jiringlamaydi: ro'yxatda "Kechikkan" bo'lib turadi. */
    static final long OLD = 12 * 3600_000L;

    final long id, at, patientId;
    final String hour, patient, what, place, allergies;

    Dose(JSONObject o) throws JSONException {
        id = o.getLong("id");
        at = o.getLong("at");
        patientId = o.optLong("patientId");
        hour = o.optString("hour");
        patient = o.optString("patient");
        what = o.optString("what");
        place = o.optString("place");
        allergies = o.optString("allergies");
    }

    static List<Dose> list(JSONObject plan) {
        List<Dose> all = new ArrayList<>();
        JSONArray rows = plan.optBoolean("rings") ? plan.optJSONArray("doses") : null;
        for (int i = 0; rows != null && i < rows.length(); i++) {
            try { all.add(new Dose(rows.getJSONObject(i))); } catch (JSONException broken) { /* bitta buzuq yozuv qolganini to'xtatmaydi */ }
        }
        return all;
    }

    /** Qachon jiringlashi kerak: ukol vaqti yoki "Eshitdim" dan keyingi qayta eslatma. */
    long ringAt(JSONObject heard) { return Math.max(at, heard.optLong(String.valueOf(id))); }

    static List<Dose> due(List<Dose> all, JSONObject heard, long now) {
        List<Dose> due = new ArrayList<>();
        for (Dose d : all) if (d.ringAt(heard) <= now && d.at > now - OLD) due.add(d);
        return due;
    }

    /** Eng yaqin jiringlash vaqti, bo'lmasa -1. */
    static long next(List<Dose> all, JSONObject heard, long now) {
        long next = -1;
        for (Dose d : all) {
            long ring = d.ringAt(heard);
            if (Math.max(ring, now) - d.at < OLD && (next < 0 || ring < next)) next = ring;
        }
        return next;
    }

    static List<String> names(List<Dose> doses) {
        LinkedHashSet<String> names = new LinkedHashSet<>();
        for (Dose d : doses) names.add(d.patient);
        return new ArrayList<>(names);
    }
}
