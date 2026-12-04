#!/bin/sh
# Prépare le serveur FTP de test puis démarre ProFTPD au premier plan.
set -eu

FTP_PASSWORD="${FTP_PASSWORD:-ftppass}"
FTP_PUBLIC_HOST="${FTP_PUBLIC_HOST:-127.0.0.1}"
FTP_MAX_CLIENTS_PER_HOST="${FTP_MAX_CLIENTS_PER_HOST:-5}"
PHOTOS_ROOT=/var/www/html/photos

# Compte FTP identique à la configuration de l'application (user www-data)
echo "www-data:${FTP_PASSWORD}" | chpasswd

sed -e "s/__PUBLIC_HOST__/${FTP_PUBLIC_HOST}/" \
    -e "s/__MAX_CLIENTS_PER_HOST__/${FTP_MAX_CLIENTS_PER_HOST}/" \
    /etc/proftpd/proftpd.conf.template > /etc/proftpd/proftpd.conf

# Jeu de données repris à zéro à chaque démarrage (les tests modifient les albums)
rm -rf "$PHOTOS_ROOT"
mkdir -p "$PHOTOS_ROOT/demo_1/voyage" "$PHOTOS_ROOT/demo_2"

# 1x1 PNG, identique à celui des tests Playwright
PIXEL_PNG='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg=='
for photo in "$PHOTOS_ROOT/demo_1/photo-1.png" "$PHOTOS_ROOT/demo_1/photo-2.png" "$PHOTOS_ROOT/demo_1/voyage/photo-3.png"; do
  printf '%s' "$PIXEL_PNG" | base64 -d > "$photo"
done

# Même format que _info.md généré par l'application
printf '# Demo 1\n\n- **Date** : 20 Juin 2020\n- **Auteur** : Bob\n- **Lieu** : Paris\n- **thumbnail** : photo-1.png\n\n' > "$PHOTOS_ROOT/demo_1/_info.md"
printf '# Voyage\n\n- **Date** : \n- **Auteur** : \n- **Lieu** : \n- **thumbnail** : \n\n' > "$PHOTOS_ROOT/demo_1/voyage/_info.md"
printf '# Demo 2\n\n- **Date** : \n- **Auteur** : \n- **Lieu** : \n- **thumbnail** : \n\n' > "$PHOTOS_ROOT/demo_2/_info.md"
chown -R www-data:www-data "$PHOTOS_ROOT"

mkdir -p /var/log/proftpd /run/proftpd
exec proftpd -n -c /etc/proftpd/proftpd.conf
