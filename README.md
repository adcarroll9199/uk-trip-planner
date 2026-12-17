# UK Trip Planner

A shared trip planner for up to five travelers: flights, lodging, rental car, places to visit (with "must see" stars), a to-do list, and a map you can zoom and scroll. It works on phones, tablets and laptops, and keeps working with a weak signal on the trip.

![Today on a phone](docs/screenshots/today-phone.png)

Everyone edits the same trip through one private link. There are no accounts or passwords. The link itself is the key.

**Want to look around first?** Open the site and add `#demo` to the end of the address. It's a practice trip: nothing you type is saved or shared.

The setup takes about 30 minutes, once. You need a Google account (for Firebase) and your GitHub account.

Two free services are involved:

- **Firebase** is Google's free online database. It's where your trip details live so all five phones see the same thing.
- **GitHub Pages** is free website hosting from GitHub. It's what puts the app on the internet at a web address.

---

## Step 1. Create the Firebase project

1. Go to <https://console.firebase.google.com> and sign in with your Google account.
2. Click **Create a project** (or **Add project**).
3. Name it something like `uk-trip-2027`, then click **Continue**.
4. Google Analytics: you can switch it **off**. The app doesn't need it. Click **Create project**, wait a moment, then click **Continue**.

## Step 2. Add a Web app and copy its settings

1. On the project's home page, click the **web icon `</>`** ("Add app" and then "Web").
2. Give it a nickname such as `trip-planner`. Leave "Firebase Hosting" **unticked**. Click **Register app**.
3. You'll see a block of code containing `const firebaseConfig = { ... }`. Copy just the part between the curly braces `{ ... }`.
4. Open the file `js/config.js` from this project in any text editor. (On GitHub's website you can also click the file and then the pencil icon to edit.)
5. Replace `null` with your settings. Before:

   ```js
   export const firebaseConfig = null;
   ```

   After (these values are made-up placeholders; use yours):

   ```js
   export const firebaseConfig = {
     apiKey: 'AIzaSy-EXAMPLE-ONLY',          // identifies your project to Google
     authDomain: 'uk-trip-2027.firebaseapp.com', // your project's web address at Google
     projectId: 'uk-trip-2027',              // the short name of your project
     appId: '1:1234567890:web:abcdef123456', // identifies this web app
     // Other lines (storageBucket, messagingSenderId) are fine to leave in or out.
   };
   ```

6. Save the file.

These values are **not secrets**. They are meant to be public, so don't worry about them being visible. What protects your trip is the database rules in Step 3 plus your private trip code.

## Step 3. Create the database and paste the rules

1. In the Firebase console's left menu, click **Build**, then **Firestore Database**, then **Create database**.
2. Choose a location. For a UK trip, **europe-west2 (London)** is a good choice. **You can't change this later.** Click **Next**.
3. Choose **Start in production mode**, then **Create**. Wait for it to finish.
4. Click the **Rules** tab.
5. Open the file `firestore.rules` from this project, select everything in it, and copy it.
6. In the Firebase Rules editor, delete what's there, paste your copy, and click **Publish**.

What the rules do: they let anyone who knows a trip's long random code read and change that trip, and nothing else. Think of the code as a spare house key: whoever holds it can come in.

## Step 4. Put the app on GitHub and turn on Pages

1. Go to <https://github.com> and click **New repository** (the green button, or the **+** at the top right).
2. Name it, for example, `uk-trip`. Choose **Public**. Free GitHub Pages on a personal account needs a public repository.

   **Is that safe?** The *app's code* is public, but your *trip data is not in it*. Your data lives in Firebase, behind the private trip code. Never put trip details (confirmation numbers, addresses) into files in the repository.
3. Click **Create repository**.
4. Get the files in. Pick **one** of the two ways:

   **Option A: upload through the website (easiest).** On the new repository page click **uploading an existing file**, drag in everything from this project's folder (including the hidden `.github` folder and `.nojekyll` file; if your computer hides them, use Option B), and click **Commit changes**.

   **Option B: with git** (if you have it installed). Run this inside the project folder:

   ```bash
   # Replace YOUR-USERNAME and uk-trip with your own GitHub name and repo name
   git remote add origin https://github.com/YOUR-USERNAME/uk-trip.git
   ```

   ```bash
   # Make sure your branch is called main, then upload everything
   git branch -M main
   git push -u origin main
   ```

5. In your repository click **Settings**, then **Pages** (left menu). Under **Build and deployment**, set **Source** to **GitHub Actions**.
6. Click the **Actions** tab. A workflow called "Deploy to GitHub Pages" runs by itself on every push to `main`. If it hasn't started, open it and click **Run workflow**. Wait for the green tick (about a minute).
7. Your site is now at `https://YOUR-USERNAME.github.io/uk-trip/`.

## Step 5. Start the trip and share the link

1. Open your site's address. Tap **Start a new trip**.
2. Open **Settings** and fill in the trip name, the start and end dates, and the five travelers' names. Tap **Save**.
3. The app then asks who you are. Pick your name from the list. (You can change this later in Settings with **Change who I am**.)
4. Tap **Copy share link** and send it to the other four (text message, WhatsApp, email).
5. Each person opens the link once. After that, the same phone remembers the trip.

If you see a yellow banner saying "Firebase not set up yet", Step 2 didn't take: check `js/config.js` was saved and re-uploaded.

## Step 6. Add it to the Home Screen

This makes it look and open like a normal app.

- **iPhone or iPad:** open the link in **Safari**, tap the **Share** button, then **Add to Home Screen**, then **Add**.
- **Android:** open the link in **Chrome**, tap the **three dots (⋮)**, then **Add to Home screen** (or **Install app**).

## Step 7. Before you leave: save the map for offline

Do this on **each phone**, on Wi-Fi:

1. Open the app and go to **Map**. Pan and zoom over every area you'll visit, at the zoom levels you'll want to use on the ground (city streets need a closer zoom than road trips). Map tiles you've viewed are saved on the phone, up to about 1,500 of them.
2. Open **Bookings** (flights, lodging, car) so the details are saved too.

On the trip, anything you've already looked at still works with no signal, and changes sync when you're back online.

### Weather on the Today screen

The **Today** screen shows the forecast for wherever you are: the temperature now, today's high and low, the chance of rain, and the next 8 hours, with a 📍 showing the town you're in (e.g. "Bath, England"). The first time, tap **Show my local weather** and allow location when your phone asks. Your location is only used to look up the weather and is not saved to the shared trip. If location is turned off, the app shows the forecast for tonight's hotel instead. Without signal, it keeps showing the last forecast it got and tells you what time that was. Tap **°F → °C** to switch units (each phone remembers its own choice). The forecast comes from the free Open-Meteo service.

## Keep it private

- **Anyone with the link can view and edit your trip.** Don't post it publicly.
- Don't type passport numbers or card details into the app.
- If the link leaks, start a new trip (Step 5) and re-enter your details, or ask for help copying the data over. Then stop using the old link.

## Updating the app

If you change any file (for example editing the app's code), open `sw.js` and bump the `SHELL` version number (for example `'trip-shell-v4'` to `'trip-shell-v5'`) before you upload. Phones then pick up the new version the next time the app is opened after that.

## For developers

```bash
npm test      # unit tests
npm run e2e   # browser tests (Playwright)
```

No build step: it's plain HTML, CSS and JavaScript modules.
