package uz.medsoft.app;

import java.net.URI;
import java.util.Locale;

/** Hamshira qo'lda yozgan server manzilini to'g'rilaydi. */
final class Address {
    static final class Bad extends Exception {
        final String code;
        Bad(String code) { super(code); this.code = code; }
    }

    /** Natija doim "/" bilan tugaydi. Shifrlanmagan http faqat klinikaning ichki tarmog'ida mumkin. */
    static String clean(String typed) throws Bad {
        String text = typed == null ? "" : typed.trim();
        if (text.isEmpty() || text.contains(" ")) throw new Bad("address");
        boolean bare = !text.contains("://");
        try {
            URI uri = new URI(bare ? "http://" + text : text);
            String host = uri.getHost(), scheme = uri.getScheme().toLowerCase(Locale.ROOT);
            if (host == null || uri.getUserInfo() != null || !(scheme.equals("http") || scheme.equals("https"))) throw new Bad("address");
            host = host.toLowerCase(Locale.ROOT);
            boolean local = local(host);
            if (bare) scheme = local ? "http" : "https";
            if (scheme.equals("http") && !local) throw new Bad("insecure");
            String path = uri.getPath() == null ? "/" : uri.getPath().replaceAll("/*$", "/");
            return scheme + "://" + host + (uri.getPort() > 0 ? ":" + uri.getPort() : "") + path;
        } catch (java.net.URISyntaxException e) { throw new Bad("address"); }
    }

    static boolean local(String host) {
        if (host.matches("\\d+\\.\\d+\\.\\d+\\.\\d+")) return host.matches("(10|127)\\..*|192\\.168\\..*|172\\.(1[6-9]|2\\d|3[01])\\..*");
        return !host.contains(".") || host.endsWith(".local") || host.endsWith(".lan");
    }

    private Address() {}
}
