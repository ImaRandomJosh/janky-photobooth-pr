# Guest photo pickup

A guest scans one QR and saves separate, full-resolution pictures without signing in. The Samsung tablet still controls the Pixel over the local network. The guest phone can use cellular data. Both the Pixel and the guest need internet access.

## Try the sample

[Four photos](https://photobooth-pickup-7mxv.youngtrout4096.chatgpt.site/) · [One](https://photobooth-pickup-7mxv.youngtrout4096.chatgpt.site/?n=1) · [Seven](https://photobooth-pickup-7mxv.youngtrout4096.chatgpt.site/?n=7) · [Expired](https://photobooth-pickup-7mxv.youngtrout4096.chatgpt.site/?n=expired)

The public demo contains only stock JPEGs from [Unsplash](https://unsplash.com/license). The exact source URLs are in [demo/build.sh](demo/build.sh). It has no connection to the camera or your Google account. **Do not enter the demo address on the phone's admin page.**

| Guest phone | What to do | Test result |
| --- | --- | --- |
| Android Chrome | Tap **Save all 4 photos**. Choose **Allow** if asked. | A tester found all four in the gallery. Other devices may put them in Downloads. |
| iPhone | Tap **Save all 4 photos**, then choose the down arrow marked **Save 4 Images**. | A tester saved all four via the share sheet. Recheck the new guide with a first-time guest. |
| Samsung Internet | Try batch saving and check both Gallery and Downloads. | Pending |

Guests can tap any preview to open the original or use **Having trouble?** for one at a time. The iPhone guide uses the number in this batch. iOS controls the menu and wording. The website cannot confirm the final destination. A set of more than six photos is shown in groups to limit memory use. No files are zipped or converted.

## How it works

The page in `public/` reads the photos straight from Google Drive with an API key. There is no server.

- When a session ends, the phone uploads `pickup.json`, a list of the kept photos in order with an expiry date. It shares the list and those photos with anyone who has the link. It doesn't share the folder.
- The QR contains `https://your-site/p#LIST_ID.SECRET`. The part after `#` never reaches the web host. The page doesn't check the secret: whoever has the list's Drive ID can read it.
- The page hides expired sets, but the files stay shared by link in Drive. Delete them there to end access.

## Test without credentials

Use Node 22.22.2+, 24.15+ or 26+. From `guest/`, run `npm ci`, then `npm test`. The Android tests share [test/pickup.json](test/pickup.json).

`npm run demo` builds the sample site into `dist/`. Its `?n=` selector supports 0–7 samples.

## Set up the page

### Run it on your computer

1. In [Google Cloud Credentials](https://console.cloud.google.com/apis/credentials), create an API key. Limit it to the **Google Drive API**, and to these websites: `http://YOUR_PC_ADDRESS:8080/*` and `http://localhost:8080/*`.
2. Put it in `guest/.env` (not committed): `DRIVE_API_KEY=your-key`
3. From `guest/`, run `npm ci` once, then `npm run dev`. It prints the addresses to use. Allow Node through the firewall on private networks.
4. Install a debug build of the app on the booth phone. Only debug builds accept `http://`, and only for addresses on the local network.
5. In **Admin → Guest links**, turn on **Guest page**, enter `http://YOUR_PC_ADDRESS:8080` and save.
6. Take photos, end the session, and scan the QR with a phone on the same Wi-Fi.

If the page can't load the photos, the browser console shows Google's reason. The iPhone share sheet needs HTTPS, so test it on the deployed page.

### Deploy it to Firebase Hosting

[guest-page.yml](../.github/workflows/guest-page.yml) tests, builds and deploys the page when `guest/` changes on `feature/janky-photobooth`. You can also run it by hand from the **Actions** tab, as long as that's the repo's default branch. The built site isn't committed. The headers and the `/p` address are set in [firebase.json](firebase.json).

Set it up once. Replace `photos.example.com` with your own address. It isn't stored in the repo.

1. In the [Firebase console](https://console.firebase.google.com), create a project. Open **Hosting** and choose **Get started**. Skip its command-line steps. The free Spark plan is enough.
2. Let GitHub deploy without a stored key, in the [Google Cloud console](https://console.cloud.google.com) for that project:
   1. Enable the [IAM Service Account Credentials API](https://console.cloud.google.com/apis/library/iamcredentials.googleapis.com).
   2. In [Service Accounts](https://console.cloud.google.com/iam-admin/serviceaccounts), create an account (any name, such as `guest-page-deployer`) with the roles **Firebase Hosting Admin**, **API Keys Viewer** and **Service Usage Consumer**. It doesn't need a key.
   3. In [Workload Identity Federation](https://console.cloud.google.com/iam-admin/workload-identity-pools), create a pool named `github`. Add an **OpenID Connect (OIDC)** provider named `janky-photobooth` with the issuer `https://token.actions.githubusercontent.com` and the default audience.
   4. Map `google.subject` to `assertion.sub`, and `attribute.repository_id` to `assertion.repository_id`. Add the condition below, so only this branch can deploy. `https://api.github.com/repos/OWNER/REPO` shows the repo's `id`.

      ```
      assertion.repository_id=='REPO_ID' && assertion.ref=='refs/heads/feature/janky-photobooth'
      ```
   5. On the pool's page, choose **Grant access**, then service account impersonation. Pick that service account, and allow only identities whose `repository_id` is your repo's `id`. Skip the config file it offers.
3. In the same project, enable the [Google Drive API](https://console.cloud.google.com/apis/library/drive.googleapis.com). In [Credentials](https://console.cloud.google.com/apis/credentials), create an API key just for this site. Limit it to the **Google Drive API** and to the websites `https://PROJECT_ID.web.app/*` and `https://photos.example.com/*`. Anyone can read this key in the page, so these limits are what protect it.
4. In the GitHub repo, open **Settings → Secrets and variables → Actions**. Add the API key as a secret named `DRIVE_API_KEY`. On the **Variables** tab, add `FIREBASE_PROJECT_ID`, `FIREBASE_SERVICE_ACCOUNT` set to the service account's full email, and `FIREBASE_WORKLOAD_PROVIDER` set to `projects/PROJECT_NUMBER/locations/global/workloadIdentityPools/github/providers/janky-photobooth`. The project number is on the Google Cloud console's welcome page.
5. Push the branch, or run **Deploy guest page** from the **Actions** tab.
6. Open `https://PROJECT_ID.web.app/p`. Without a QR key it should say **Link unavailable**.
7. In **Firebase → Hosting**, choose **Add custom domain** and enter `photos.example.com`. Add the DNS records it shows. On Cloudflare, choose **DNS only**, so Firebase can issue the HTTPS certificate. This can take up to a day.
8. On the booth, open **Admin → Guest links**, turn on **Guest page**, enter `https://photos.example.com` and save.
9. End a real session and scan its QR on an Android phone and an iPhone, both on cellular. Save the photos. Repeat with more than six photos.

## Camera rehearsal

Build a separate **Booth Pickup Test** app with the guest origin preset. Replace the example host with your deployed HTTPS hostname, without a path or trailing slash.

```sh
./gradlew -PpickupTest -PpickupOrigin=https://photos.example.com :app:assembleDebug
```

Only this debug variant reads the build option. An explicit value saved in **Admin → Guest links** takes priority, including when the operator has turned the guest page off. Check **Guest page** and the exact origin before taking photos. Never put client credentials in Gradle options.

1. On the Pixel, open the test app and use the booth QR control to set its password. On the same Wi-Fi, open the booth address on the tablet and compare the certificate fingerprint with the phone.
2. On the operator's device open `/admin`, enter the device client's ID and secret once, then choose **Connect Google Drive**. Approve the displayed code at [Google device sign-in](https://www.google.com/device) using the test account. Verify **Check folder** opens the configured Drive root. Each new installation needs its own authorization. See [Google Drive setup](../PHOTOBOOTH.md#google-drive-auth-admin-page).
3. Use the controller to take four pictures and end the session. Scan the QR from a separate phone. Start a one-photo session and make sure the first link still loads four pictures. Restart the camera and check that `/photos` shows both groups with their QR codes.

For an emulator, use a simulated camera and forward a loopback port with ADB. The optional `BoothEmulatorSetupTest` prepares the HTTPS server for a controller test. It runs only on a `ranchu` emulator with the `.pickup` package and the instrumentation argument `-e boothRehearsal setup`. Supply a random password of at least 24 characters via the app's private `no_backup/rehearsal-password` file. The test removes that input, leaves existing passwords unchanged and exports the public TLS certificate to `cache/booth.cer`. Trust that certificate for this test connection only. Keep Google credentials outside the repository and use the normal admin login.

## Wedding rehearsal and recovery

- Capture five shots, delete one, select a frame or filter and end the session. Check the QR shows four. Test portrait, landscape and framed shots.
- Scan on two phones, including one on cellular. Start a new session before saving. Check both phones show the first group's four edited pictures, without the deleted shot. Ask a first-time guest to find them in Photos or Gallery without coaching.
- Try one and seven photos, a cancelled iPhone menu and denied Android downloads. Record taps, time to ready, device, browser and destination.
- Interrupt the Pixel's network during upload and restart the app. After reconnection open `/photos` on the booth. Match the time and photos with the group before sharing its QR code. If an upload permanently fails, retrieve the kept originals on the Pixel.
- If the guest page is unavailable, turn off **Guest page** and save. Later sessions use a QR for a link-shared Drive folder instead. Sessions already queued keep their original mode.
