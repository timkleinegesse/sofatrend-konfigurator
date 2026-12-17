three.js 0.187.0 (MIT, siehe three.LICENSE), gebuendelt mit esbuild:
Kern + OrbitControls + RoundedBoxGeometry als ein ES-Modul (three.min.js).
Wird nur von planer.html geladen. Neu bauen: three@0.187.0 und esbuild
installieren, entry.js mit den benoetigten Exporten, dann
  esbuild entry.js --bundle --minify --format=esm --target=es2020 --outfile=three.min.js
