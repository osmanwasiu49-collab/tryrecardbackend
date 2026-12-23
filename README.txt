RECARD WEBSITE - landing page + app

What is in this folder
  index.html     the landing page people see first (4 tabs: Home, Features, Report cards, Get started)
  img/           pictures used by the landing page
  app/           the Recard app itself (its own index.html, sw.js, manifest.json and icons/)

How to put it online (GitHub + Cloudflare)
  1. In your GitHub repo, DELETE the old files: index.html, "index (1).html", sw.js, manifest.json and the icons folder.
     (The app now lives inside the app folder, so the old copies at the top level are no longer needed.)
  2. Upload everything in this folder: index.html, the img folder and the app folder.
     Drag the folders in so their contents are kept.
  3. Commit. Cloudflare updates your site in a minute or two.

Your site address shows the landing page. Every "Download the app" button opens the app at /app/ on its Install card,
where one tap adds it to the home screen (Android: Add Recard to your home screen; iPhone: Share > Add to Home Screen).

If you already had the app installed from the old address
  The first visit may still show the old app once. Visit again and you will see the landing page.
  Your classes, students and scores are kept. Open /app/ to carry on.

Updating later
  - Landing page text or pictures: replace index.html (and the img folder if you changed pictures).
  - The app: replace app/index.html. Phones pick it up the next time they open it.
