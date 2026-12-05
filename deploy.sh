#!/bin/sh
# Compila en una copia aparte (el sitio sigue en línea) y publica.
set -e
APP=/var/www/siresa; W=/var/lib/siresa/build; OLD=/var/lib/siresa/next-anterior
rm -rf $W $OLD; mkdir -p $W
cd $APP; tar --exclude=./.next -cf - . | tar -xf - -C $W; chown -R siresa:siresa $W
cd $W
sudo -u siresa -H env NEXT_TELEMETRY_DISABLED=1 NODE_OPTIONS=--max-old-space-size=1536 npm run build > $W/build.log 2>&1 || { tail -30 $W/build.log; exit 1; }
cp -r .next/static .next/standalone/.next/static; [ -d public ] && cp -r public .next/standalone/; rm -f .next/standalone/.env
mv $APP/.next $OLD; mv .next $APP/.next
systemctl restart siresa; sleep 5; systemctl is-active siresa
cd /; rm -rf $W $OLD; echo Publicado
