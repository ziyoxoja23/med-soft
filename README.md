# Med Soft

Klinika boshqaruv tizimi: reception, doktor, hamshira, kassa, buxgalteriya, apteka, ombor, CEO va dasturchi (admin) uchun alohida panellar.
React (Vite), Node.js (Express), SQLite.

## Lavozimlar

| Lavozim | Nima qiladi |
| --- | --- |
| Reception | Bugun ishdagi doktorlar, navbat, bemor va allergiyasini kiritish, lidlar, mijozlar bazasi, hisob ochish |
| Doktor | Navbatini ko'radi, kasallik varaqasi yozadi, ukol tayinlaydi, hamshiraga ish topshiradi |
| Hamshira | Smenadagi hamshirada hamma bemorlarning ukol vaqtida jiringlaydi va ism o'qiladi; ukolni va berilgan ishlarni belgilaydi |
| Kassa | To'lov qabul qiladi, pul qaytaradi, chek chiqaradi, chiqim yozadi |
| Apteka | Dori va mahsulotlarni ombordan oladi, bemorga beradi va hisobiga yozadi |
| Omborchi | Kirim (yetkazib beruvchi, narx, muddat), aptekaga va bo'limlarga chiqim, hisobdan chiqarish, sanab to'g'rilash. Muddati eng yaqin partiya birinchi ketadi |
| CEO | Doktor va hamshiralar smenasini qo'yadi, smenaga bemorlarni biriktiradi. Kirim, chiqim, foyda, doktor va hamshiralar natijasi, xodimlar, narxlar |
| Buxgalter | Oylik, avans, mukofot, chiqim, qarz va kassa topshirish. Kasallik ma'lumotini ko'rmaydi. Oylikni CEO tasdiqlaydi, har bir xodim faqat o'z oyligini ko'radi |
| Menejer | Hamshira va doktorlarga vazifa yozadi, bajarilishini kuzatadi, lidlar va mijozlar bilan ishlaydi. Pul va kasallik ma'lumotini ko'rmaydi |
| Admin | Yuqoridagilarni ko'rish, tizim holati, baza jadvallari, amallar tarixi, zaxira nusxa |

Kasallik varaqalarini faqat doktor, hamshira va admin ko'radi.

## Ukol eslatmalari

Doktor ukol tayinlaganda tizim har bir ukol uchun alohida yozuv yaratadi. Hamshiraga tayinlangan zahoti va ukol vaqtidan
10 daqiqa oldin ovozli eslatma boradi. 30 daqiqa kechiksa, hamshira va doktorga qayta xabar ketadi.
Eslatmalar sayt ochiq turganda ko'rinadi.

Telefonda hamshira va doktorning bosh ekrani bitta: "Eslatma" (`src/pages/Today.jsx`). Eng yaqin ish katta kartada turadi va bir bosishda
belgilanadi, adashilsa 10 daqiqa ichida qaytariladi. Ovoz turi va balandligi "Sozlamalar" bo'limida. Vazifaga soat yozilsa, o'sha vaqtda eslatiladi.

Ismni ElevenLabs ovozi o'qiydi (`server/voice.js`). U yerga faqat bemorning ism familiyasi yuboriladi, tashxis, dori va telefon yuborilmaydi.
Har bir ism bir marta tayyorlanadi va baza yonidagi `voice/` papkada saqlanadi. Xizmat ishlamasa, qurilmaning o'z ovozi o'qiydi.

## Ishga tushirish

Node.js 22.13 yoki yangisi kerak.

```sh
npm ci
npm run build
ADMIN_PASSWORD='kuchli-parol' npm start     # http://localhost:3000, login: admin
```

`DEMO=1 npm start` bo'sh bazani namunaviy ma'lumot bilan to'ldiradi (parollar `demo123`). Haqiqiy klinikada ishlatmang.

Ishlab chiqishda ikki terminal: `DEMO=1 npm run dev:server` va `npm run dev`.

| O'zgaruvchi | Vazifasi |
| --- | --- |
| `PORT` | Port, odatda 3000 |
| `DB_FILE` | Baza fayli, odatda `data/med-soft.db` |
| `ADMIN_PASSWORD` | Birinchi admin paroli. Berilmasa, tasodifiy parol konsolga yoziladi |
| `ELEVENLABS_API_KEY` | Ovozli eslatma kaliti. Berilmasa, ismni qurilmaning o'z ovozi o'qiydi |
| `ELEVENLABS_VOICE_ID` | Ovoz, odatda o'zbekcha ayol ovozi (Guli) |
| `BACKUP_DIR` | Kunlik zaxira papkasi, odatda baza yonidagi `backup/` |
| `TRUST_PROXY` | nginx yoki boshqa proksi ortida bo'lsa `1` |

O'zgaruvchilarni `.env` fayliga yozish mumkin, u gitga tushmaydi.

### Klinikaning o'z kompyuteriga o'rnatish (Windows)

64 bitli Windows 10 yoki yangirog'i kerak. `MedSoft-Ornatish.exe` ikki marta bosiladi, oxirgi oynada havola, login va parol chiqadi. Boshqa kompyuter va telefonlar shu havolaga klinika tarmog'idan brauzer orqali kiradi.

- **Joyi:** dastur `C:\Program Files\MedSoft`, bemorlar bazasi, hujjatlar va kunlik zaxira `C:\ProgramData\MedSoft`. Dastur kompyuter yonganda o'zi ishga tushadi ("Med Soft" vazifasi).
- **Yangilash:** yangi `MedSoft-Ornatish.exe` ni ustiga o'rnatish, baza va parollar qoladi.
- **Boshlash menyusi:** "Admin parolini tiklash" va "Zaxirani fleshkaga ko'chirish". Kompyuter buzilsa ham baza qolishi uchun zaxirani haftada kamida bir marta boshqa diskka oling.
- **Tiklash:** "Med Soft" vazifasini to'xtating (Disable, End), `zaxira\med-soft-SANA.db` ni `data\med-soft.db` o'rniga, `zaxira\files` ni `data\files` ga ko'chiring, `data\med-soft.db-wal` va `-shm` ni olib qo'ying, vazifani yoqing.
- **Sozlamalar:** `C:\ProgramData\MedSoft\sozlama.env` (pastdagi jadval), xatolar `jurnal.txt` da.
- HTTPS yo'q, shuning uchun iPhone'ga o'rnatish va ilova yopiq turgandagi eslatma ishlamaydi. Android ilova shu manzilga ulanadi va yopiq turganda ham eslatadi. Tarmoqdan begonalar foydalanmasin: mehmonlar Wi-Fi'si alohida bo'lsin.

O'rnatuvchini yig'ish: `bash deploy/windows/yigish.sh` (Linux, `nsis` kerak). Har o'zgarishda u GitHub Actions'da haqiqiy Windows'da sinaladi (`deploy/windows/sinov.ps1`).

### Internetdagi serverga o'rnatish

Ubuntu 22.04 yoki yangiroq server, kamida 2 GB xotira. Demo ma'lumot va demo parollar tushmaydi: baza bo'sh, bitta admin bo'ladi.

```sh
git clone https://github.com/ziyoxoja23/med-soft.git && cd med-soft
sudo bash deploy/ornatish.sh klinika.uz     # domen avval shu server IP manziliga yo'naltirilgan bo'lsin
sudo bash deploy/ornatish.sh                # yoki klinika ichidagi Linux kompyuter: faqat ichki tarmoq, HTTPS siz
```

Skript Docker'ni, dasturni va HTTPS'ni sozlaydi, oxirida manzil va admin parolini yozadi. Kirgach, bosh sahifadagi "Klinikani sozlash" qadamlarini bajaring. Internetda 80 va 443 portlari ochiq bo'lsin.
HTTPS siz (ichki tarmoqda) sayt ishlaydi, lekin iPhone'ga o'rnatish va ilova yopiq turgandagi eslatma ishlamaydi.

- **Yangilash:** `git pull && sudo bash deploy/ornatish.sh`
- **Sozlamalar:** `deploy/.env` (pastdagi jadval), keyin skript qayta ishga tushiriladi.
- **Zaxira:** har kuni `deploy/backup/` ga baza va hujjatlar tushadi, 14 kunlik turadi. Holati admin panelidagi "Tizim holati" da. Server buzilsa ham qolishi uchun bu papkadan boshqa joyga nusxa oling.
- **Tiklash:** `deploy/` ichida `sudo docker compose stop app`, `backup/med-soft-SANA.db` ni `data/med-soft.db` o'rniga, `backup/files/` ni `data/files/` ga ko'chiring (`data/med-soft.db-wal` va `-shm` qolgan bo'lsa, oldin olib qo'ying), `sudo chown -R 1000:1000 data`, `sudo docker compose start app`.

Internetga faqat HTTPS orqali chiqaring. Jonli yangilanish `/api/live` manzilida WebSocket orqali ishlaydi: nginx uchun shu manzilga `proxy_http_version 1.1; proxy_set_header Upgrade $http_upgrade; proxy_set_header Connection "upgrade"; proxy_set_header Host $host;` yozing. nginx ortida bo'lsa, hujjat yuklash uchun `client_max_body_size 32m;` yozing.

Bemor hujjatlari (rentgen, tahlil) baza yonidagi `files/` papkada turadi (odatda `data/files/`). Admin panelidan yuklab olinadigan zaxiraga
fayllarning o'zi kirmaydi, kunlik avtomatik zaxiraga esa kiradi.

## Sinov versiyasi

`npm run build:demo` serversiz versiyani `docs/` ga yig'adi (GitHub Pages uchun). U `core/` dagi o'sha qoidalarni ishlatadi,
faqat baza brauzerning localStorage'ida turadi.

## Mobil ilova (Android)

`mobile/` doktor va hamshiralar uchun Android ilovasi. Birinchi ochilganda server manzili so'raladi yoki sinov rejimi tanlanadi.
Xonalar bitta jadvalda turadi (`wards.kind`: doktor xonasi, palata yoki oddiy xona). CEO va admin ularni Sozlamalar, Xonalar bo'limida qo'shadi va turini almashtiradi. Ichida bemor yotgan palatani o'zgartirib bo'lmaydi.

Telefon ko'rinishi `src/phone.css` faylida (640 px gacha), kompyuter ko'rinishiga ta'sir qilmaydi. Smenadagi hamshirada `ShiftService` server bilan aloqani ushlab turadi: ko'chadan ukolga odam kelsa, ilova yopiq bo'lsa ham darhol eslatadi.

Ilova bir kunlik ukol jadvalini telefonda saqlaydi va vaqti kelganda budilnik kabi jiringlaydi: ilova yopiq, ekran qulflangan yoki
internet uzilgan bo'lsa ham. Yopiq turganda jadvalni har 10 daqiqada serverdan yangilaydi.

Yig'ish: `mobile/build.sh` (kerakli dasturlar fayl boshida yozilgan). Imzo kalitini yo'qotmang: u bo'lmasa, yangi versiya eskisining ustiga o'rnatilmaydi.

## Mobil ilovaning veb-sayti

Doktor va hamshira ilovani brauzerda ham ochadi: serverda `/ilova` manzili, sinov versiyasida `ilova.html`. Bu o'sha kodning o'zi, faqat `<html class="webapp">` bilan ochiladi.
Telefonda ko'rinishi Android ilovasi bilan bir xil. Kengroq oynada ko'k yon menyu (`src/AppRail.jsx`) va keng eslatma sahifasi chiqadi, uslubi `src/webapp.css` da. Boshqa lavozimlar bu manzildan kira olmaydi.

### Telefonga o'rnatish (iPhone va Android)

Veb-ilovani bosh ekranga qo'yish mumkin: o'z belgisi bilan, to'liq ekranda va internet uzilganda ham ochiladi (`public/ilova.webmanifest`, `public/sw.js`). Sayt HTTPS manzilda turishi shart.

- iPhone, Chrome yoki Safari (iOS 16.4 va undan yangi): manzilni oching, "Ulashish" belgisi, "На экран Домой" (Add to Home Screen), "Добавить" (Add).
- Android va kompyuterdagi Chrome: ilova ichidagi "O'rnatish" tugmasi.

O'rnatilgan ilovada "Eslatma hali yoqilmagan" qatori bosilsa, ilova yopiq turganda ham ukol vaqtida xabar keladi (belgilanmasa 5, 10 va 15 daqiqadan keyin yana). Bu faqat o'z serveringizda ishlaydi, sinov versiyasida emas. iPhone'da xabar telefonning odatdagi ovozi bilan chiqadi, ism esa ilova ochiq turganda o'qiladi. Xabar matni Apple yoki Google orqali o'tmaydi: ular faqat bo'sh turtki yetkazadi, matnni telefon klinika serveridan o'zi oladi (`server/push.js`).

Server internetga chiqa olishi kerak: `*.push.apple.com`, `fcm.googleapis.com`, `*.push.services.mozilla.com`, `*.notify.windows.com`. Kalit birinchi ishga tushganda `data/push-key.json` faylida yaratiladi. U o'chsa, telefonlar ilova keyingi ochilganda qayta ulanadi.

## Tuzilishi

- `core/` qoidalar: ruxsatlar, ukol jadvali, eslatma, hisob-kitob, baza sxemasi. Server ham, demo ham shuni ishlatadi
- `server/` Express API (`POST /api/<amal>`), SQLite, parollar (scrypt), sessiyalar
- `src/` React interfeys
- `mobile/` Android ilovasi (Java, kutubxonasiz)
- `test/` testlar: `npm test`

## DMED / DHP bilan ulanish

Admin panelidagi "DMED almashinuvi" sahifasi har bir kasallik varaqasini davlat platformasining UZ Core (HL7 FHIR R5) qoidasi bo'yicha xabarga aylantiradi. Yuborish faqat server sozlangandan keyin ishlaydi:

| O'zgaruvchi | Ma'nosi |
| --- | --- |
| `DHP_BASE_URL` | FHIR serveri. Sinov uchun `https://playground.dhp.uz/fhir`, ishchi server `https://fhir.dhp.uz` |
| `DHP_TOKEN_URL` | OAuth 2.0 token manzili (sso.dhp.uz/docs da ko'rsatiladi) |
| `DHP_CLIENT_ID`, `DHP_CLIENT_SECRET` | Vazirlik yoki Uzinfocom bergan kalit |
| `DHP_SCOPE` | Kerak bo'lsa |

Ukol yuborilganda dori nomi matn ko'rinishida ketadi: INN/ATC kodlari ro'yxati hali ulanmagan, shuning uchun qilingan har bir ukol (MedicationAdministration) yuborilmaydi, faqat tayinlov yuboriladi. Haqiqiy serverga yuborishdan oldin xabarni `validator.fhir.org` da `uz.dhp.core` bilan tekshiring.
