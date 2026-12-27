package uz.medsoft.app;

import java.util.List;

/** Ko'p telefonda o'zbekcha ovoz yo'q. U holda ism turkcha yoki ruscha ovozga mos yozuvda o'qiladi (src/lib/alarm.js bilan bir xil). */
final class Speech {
    private static final String[][] TURKISH = {{"o'", "ö"}, {"g'", "ğ"}, {"sh", "ş"}, {"ch", "ç"}, {"j", "c"}, {"q", "k"}, {"x", "h"}, {"'", ""}};
    private static final String[][] CYRILLIC = {{"o'", "у"}, {"g'", "г"}, {"sh", "ш"}, {"ch", "ч"}, {"yo", "ё"}, {"yu", "ю"}, {"ya", "я"}, {"ye", "е"}, {"ts", "ц"},
        {"a", "а"}, {"b", "б"}, {"d", "д"}, {"e", "е"}, {"f", "ф"}, {"g", "г"}, {"h", "х"}, {"i", "и"}, {"j", "ж"}, {"k", "к"}, {"l", "л"}, {"m", "м"}, {"n", "н"}, {"o", "о"},
        {"p", "п"}, {"q", "к"}, {"r", "р"}, {"s", "с"}, {"t", "т"}, {"u", "у"}, {"v", "в"}, {"x", "х"}, {"y", "й"}, {"z", "з"}, {"'", ""}};

    /** voice: telefonda bor ovoz tili (uz, tr, ru, en), lang: ilova tili. */
    static String text(List<String> names, String voice, String lang) {
        String list = String.join(", ", names);
        if (lang.equals("ru") && voice.equals("ru")) return "Пора делать укол. Пациент: " + swap(list, CYRILLIC);
        if (lang.equals("en") && voice.equals("en")) return "Injection time. Patient: " + list;
        String uz = "Ukol vaqti keldi. Bemor: " + list;
        return voice.equals("tr") ? swap(uz, TURKISH) : voice.equals("ru") ? swap(uz, CYRILLIC) : uz;
    }

    static String[] order(String lang) {
        return lang.equals("ru") ? new String[] {"ru", "uz", "tr"} : lang.equals("en") ? new String[] {"en", "uz", "tr"} : new String[] {"uz", "tr", "ru", "en"};
    }

    static String swap(String text, String[][] pairs) {
        String s = text.replaceAll("[ʻʼ’‘`]", "'");
        for (String[] p : pairs) {
            s = s.replace(p[0], p[1]);
            if (Character.isLetter(p[0].charAt(0))) s = s.replace(big(p[0]), big(p[1])).replace(p[0].toUpperCase(java.util.Locale.ROOT), p[1].toUpperCase(java.util.Locale.ROOT));
        }
        return s;
    }

    private static String big(String s) { return s.substring(0, 1).toUpperCase(java.util.Locale.ROOT) + s.substring(1); }

    private Speech() {}
}
