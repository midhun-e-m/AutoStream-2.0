# AutoStream 2

AutoStream is a car catalog and spare parts application built with Spring Boot, React and PostgreSQL. Admins can extract vehicle specifications from manufacturer pages and brochures using Groq, review the evidence and publish verified configurations. Customers can browse compatible parts, place orders and share repair guides.

## Run on Windows

1. Start Docker Desktop. Open PowerShell in backend. On a fresh checkout, generate local credentials with the commands below. See [backend/.env.example](backend/.env.example) for configuration options. Never commit your .env file.

```powershell
if (!(Test-Path .env)) {
  "DB_PASSWORD=$([guid]::NewGuid().ToString('N'))`nADMIN_PASSWORD=$([guid]::NewGuid().ToString('N'))`nDEMO=true" | Set-Content .env -Encoding ascii
}
docker compose up -d
```

2. In IntelliJ IDEA open backend/pom.xml as a Maven project. Use JDK 21 or 25, reload Maven and run auto.AutoStream from src/main/java/auto/AutoStream.java. Use backend as the working directory. Spring listens on 127.0.0.1 port 8080. The alternative with Maven installed is `mvn spring-boot:run`.
3. Open frontend in VS Code. In the terminal run `npm.cmd ci` on a fresh checkout, then `npm.cmd run dev`. Open [AutoStream](http://127.0.0.1:5173). Keep the same host for all requests. Vite forwards /api to Spring. Run `npm.cmd run build` for a production bundle.
4. Use Sign in with **admin@autostream.local** and ADMIN_PASSWORD from backend/.env. Create a separate customer via Create account. Use a private window to test both roles at once.

The database uses the autostream_data volume on 127.0.0.1 port 5447. Run `docker compose stop` from backend to stop it. Credentials are initialized once. Editing .env alone will not rotate existing passwords. Keep .env private. DEMO=true seeds the fictional Apex GT and filter only on an empty catalog. For real inventory set DEMO=false before the first start on a clean database. Back up the volume and backend/uploads together.

## Catalog and AI

- In Admin create a Car draft with separate make, model, variant and year fields. Pick a suggested make or type a custom one. For manual entry leave the URL empty. Review the draft, optionally supply an HTTPS photo, verify the details and approve. Create a Part draft against the published variant, then supply your own INR selling price and inventory. Use Spare parts to restock. Open Account as admin to advance shipments.
- For AI imports create a key at [Groq](https://console.groq.com/keys). Set GROQ_API_KEY in backend/.env and restart Spring Boot. GROQ_MODEL defaults to openai/gpt-oss-20b. Only the server uses this key. Vehicle or part names and page excerpts are sent to Groq. Manual drafts work without a key.
- Choose Manual, AI · Web or AI · File in Admin. Web accepts a final official HTTPS HTML or PDF URL on an approved host. See Importer.java for defaults. OFFICIAL_HOSTS replaces them with a comma-separated list of trusted exact hostnames. Redirects and JavaScript rendering are unsupported. File accepts PDF (up to 100 pages), UTF-8 TXT or CSV up to 10 MB. Only submit material you can share with Groq. Groq Vision (qwen/qwen3.8-27b) uses the existing GROQ_API_KEY for scanned pages. Choose up to two PDF pages per request (for example 10,11), or leave blank for automatic selection by page density. Selected pages are transmitted to Groq as images. Include the make and model in your focus and repeat with other pages for longer scans. Free-tier limits apply. Check table alignment and numeric values against the original before publishing.
- Set an optional target such as "2025 Creta, all trims and transmissions". Up to 10 ranked passages go to Groq. Each request returns up to 15 proposed configurations or parts. Narrow the target for long brochures. Check the excerpts and original tables carefully. Missing, merged or inaccurate rows are possible. Fill missing fields, correct each pairing, and approve or reject each separately. Source excerpts are stored in PostgreSQL. Uploaded originals are not retained by the app.
- Use the same make, model and year for all options. In Manual choose an existing configuration to start another option. Supply the correct trim, fuel, engine or motor, and transmission for each. Customers see one model card per year with a choice of configurations. A part has a primary configuration and optional additional verified matches at approval. They all draw from the same inventory.
- Admin → Orders shows all-time booked and delivered values, units, status filters, customer and delivery details. Cash-on-delivery values do not confirm receipt of payment.
- Select a car's links to filter parts, guides or discussions. Signed-in users can publish MP4 guides up to 200 MB and reply to guides or topics. Use browser-compatible H.264/AAC files. Orders use cash on delivery and one tracking record per part.

## Verification and deployment limits

With both servers running against a disposable database, run `node smoke.mjs` in backend. Optionally pass an MP4 file path as the first argument to test media upload and byte ranges. It creates persistent sample rows and files. Tests cover customer/admin separation, blocked URLs, manual drafts, stock, checkout, tracking and discussion. They do not exercise live AI.

This is a loopback development app. Before exposing it publicly, add HTTPS and secure cookies, per-user/IP quotas, account recovery, moderation and removal tools, and media scanning/transcoding with storage limits. MP4 header validation alone cannot verify an entire file. Review dependencies and run security tests before deployment. The current sign-in throttle is shared across the local app. Keep the backend and uploads outside the frontend document root. Serve the built frontend and proxy /api on the same origin. No online payment gateway, courier portal, email OTP or external delivery integration is configured.

## Catalog photos

Add up to 10 JPEG or PNG files per car configuration or spare part in Manual, Review queue or Inventory → Manage photos. Each may be up to 8 MB and 32 megapixels. The first photo is the cover. Existing image links appear last. Spring re-encodes uploads to JPEG up to 2048 px, flattening transparency on white. Files are stored under backend/uploads/photos when launched from backend. PostgreSQL stores UUIDs, display order and item links. Back up the uploads folder with the database.
