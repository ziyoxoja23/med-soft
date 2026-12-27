package uz.medsoft.app;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import java.io.File;
import java.io.FileNotFoundException;
import java.io.FileOutputStream;
import java.io.IOException;

/** Hujjatni boshqa dasturga (PDF ko'ruvchi, kamera) vaqtincha ulashadi. Fayllar keshda turadi, chiqqanda va qayta ochilganda o'chadi. */
public final class Files extends ContentProvider {
    private static File folder(Context c) { return new File(c.getCacheDir(), "files"); }

    static Uri create(Context c, String name) {
        folder(c).mkdirs();
        return new Uri.Builder().scheme("content").authority("uz.medsoft.app.files").appendPath(clean(name)).build();
    }

    static Uri save(Context c, String name, byte[] content) {
        Uri uri = create(c, name);
        try (FileOutputStream out = new FileOutputStream(new File(folder(c), uri.getLastPathSegment()))) { out.write(content); return uri; } catch (IOException full) { return null; }
    }

    static long size(Context c, Uri uri) { return uri == null ? 0 : new File(folder(c), clean(uri.getLastPathSegment())).length(); }

    static void clear(Context c) {
        File[] old = folder(c).listFiles();
        if (old != null) for (File f : old) f.delete();
    }

    /** Papkadan tashqariga chiqib bo'lmasligi uchun nomda faqat harf, raqam, nuqta va chiziqcha qoladi. */
    static String clean(String name) {
        String safe = (name == null ? "" : name).replaceAll("[^\\p{L}\\p{N}._-]", "_").replaceAll("^\\.+", "_");
        return safe.isEmpty() ? "fayl" : safe.length() > 100 ? safe.substring(safe.length() - 100) : safe;
    }

    private File file(Uri uri) { return new File(folder(getContext()), clean(uri.getLastPathSegment())); }

    @Override public boolean onCreate() { return true; }
    @Override public ParcelFileDescriptor openFile(Uri uri, String mode) throws FileNotFoundException { return ParcelFileDescriptor.open(file(uri), ParcelFileDescriptor.parseMode(mode)); }
    @Override public String getType(Uri uri) { return MainActivity.mime(clean(uri.getLastPathSegment()).toLowerCase(java.util.Locale.ROOT)); }

    @Override public Cursor query(Uri uri, String[] projection, String selection, String[] args, String sort) {
        String[] columns = projection == null ? new String[] {OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE} : projection;
        Object[] row = new Object[columns.length];
        for (int i = 0; i < columns.length; i++) row[i] = OpenableColumns.DISPLAY_NAME.equals(columns[i]) ? file(uri).getName() : OpenableColumns.SIZE.equals(columns[i]) ? file(uri).length() : null;
        MatrixCursor cursor = new MatrixCursor(columns, 1);
        cursor.addRow(row);
        return cursor;
    }

    @Override public Uri insert(Uri uri, ContentValues values) { throw new UnsupportedOperationException(); }
    @Override public int delete(Uri uri, String selection, String[] args) { throw new UnsupportedOperationException(); }
    @Override public int update(Uri uri, ContentValues values, String selection, String[] args) { throw new UnsupportedOperationException(); }
}
