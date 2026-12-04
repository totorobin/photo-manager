# Serveur FTP de test, proche de la production (hébergement mutualisé OVH).
# ProFTPD sur Debian stable : la bannière ProFTPD est celle observée sur les
# serveurs OVH. La version exacte de prod n'est pas publique : vérifiez-la avec
#   nc <hote_prod> 21        (la première ligne donne le serveur et la version)
FROM debian:bookworm-slim

ENV DEBIAN_FRONTEND=noninteractive
RUN apt-get update \
 && apt-get install -y --no-install-recommends proftpd-basic ca-certificates \
 && rm -rf /var/lib/apt/lists/*

COPY proftpd.conf.template /etc/proftpd/proftpd.conf.template
COPY entrypoint.sh /usr/local/bin/entrypoint.sh

EXPOSE 21 30000-30009

# Lancé via /bin/sh : pas besoin du bit exécutable sur le script
ENTRYPOINT ["/bin/sh", "/usr/local/bin/entrypoint.sh"]
