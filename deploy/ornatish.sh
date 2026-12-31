#!/usr/bin/env bash
# Med Soft'ni Ubuntu serverga o'rnatadi yoki yangilaydi.
#   sudo bash deploy/ornatish.sh klinika.uz     internetdagi server, domen shu serverga yo'naltirilgan bo'lsin
#   sudo bash deploy/ornatish.sh                klinika ichidagi kompyuter, faqat ichki tarmoq, HTTPS siz
# Qayta ishga tushirsa bo'ladi: baza, parollar va sozlamalar joyida qoladi.
set -euo pipefail
cd "$(dirname "$0")"
site=${1:-}
[ "$(id -u)" = 0 ] || { echo "sudo bilan ishga tushiring: sudo bash deploy/ornatish.sh $site"; exit 1; }
[[ -z $site || $site =~ ^[A-Za-z0-9]([A-Za-z0-9-]*[A-Za-z0-9])?(\.[A-Za-z0-9]([A-Za-z0-9-]*[A-Za-z0-9])?)+$ ]] || { echo "Domen noto'g'ri: faqat nomini yozing, masalan klinika.uz"; exit 1; }

if ! docker compose version >/dev/null 2>&1; then
  apt-get update -q && apt-get install -yq docker.io docker-compose-v2
fi

yangi=
[ -e data/med-soft.db ] || yangi=1 # admin paroli faqat bo'sh bazada kerak
umask 077
if [ ! -f .env ]; then
  printf 'SITE=%s\nADMIN_PASSWORD=%s\n# Ovozli eslatma uchun ElevenLabs kaliti (ixtiyoriy)\n#ELEVENLABS_API_KEY=\n' "${site:-:80}" "$(od -An -N9 -tx1 /dev/urandom | tr -d ' \n')" > .env
elif [ -n "$site" ]; then
  sed -i "s/^SITE=.*/SITE=$site/" .env
fi
mkdir -p data backup
chown 1000:1000 data backup # konteyner ichidagi "node" foydalanuvchisi

docker compose up -d --build --wait

site=$(sed -n 's/^SITE=//p' .env)
if [ "$site" = :80 ]; then url="http://$(hostname -I | cut -d' ' -f1)"; else url="https://$site"; fi
echo
echo "Tayyor. Sayt: $url    Doktor va hamshira ilovasi: $url/ilova"
if [ -n "$yangi" ]; then
  echo "Login: admin    Parol: $(sed -n 's/^ADMIN_PASSWORD=//p' .env)"
  echo "Kirgach, parolni Sozlamalar bo'limida almashtiring."
fi
echo "Zaxira nusxalar: $PWD/backup (har kuni, oxirgi 14 kun). Ulardan boshqa kompyuterga ham nusxa oling."
