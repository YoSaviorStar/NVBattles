# NV Ranked
Standalone Node 24 website for NV Battles. No home server or running Studio session required.

## 1. Upload to GitHub
1. Unzip the download. Create a private repository at https://github.com/new.
2. Choose uploading an existing file. Drag the contents of NV-Ranked into the root so package.json is visible at the top level. Commit to main. Never commit credentials or private links.
3. For an optional local preview install Node 24, open PowerShell in this folder and run the following. Use http://localhost:3000 in a normal window and an incognito window. Link Roblox simulates moderator Nova. Demo P2 simulates Orbit. Queue in both windows. Open Moderation in Nova's window and post results. Demo data disappears on exit. Press Ctrl+C to stop.

    node --test
    $env:DEMO="1"
    node server.js

## 2. Create the Render service
1. Open https://dashboard.render.com and choose New → Web Service. Connect GitHub and select the repo and main branch.
2. Choose Node, leave Root Directory blank if package.json is at the top level. Set Build Command to npm install and Start Command to npm start. Use one instance. Health check path is /health.
3. Deploy. Copy the HTTPS address without a trailing slash. Expect a configuration message until step 5. Never set DEMO in production. An always-on instance avoids cold starts.
4. Review the included /privacy and /terms text in server.js and customize for your community before launch. Set CONTACT to a real support address. These pages are starter copy.

## 3. Connect Roblox storage
1. Sign in at https://create.roblox.com/dashboard/credentials with permission to manage NV Battles. Under API Keys create a dedicated key for the experience. Use universe 10798573852. The starting place 93867730057303 is a different ID.
2. Under Data Stores grant the equivalents of universe-datastores.objects:read, universe-datastores.versions:read, universe-datastores.objects:update and universe-datastores.control:create. Restrict to NVRankedV1 where supported. Allow Render's outbound IP ranges from the service's Connect menu if configuring IP restrictions. Copy the key privately.
3. Render calls Open Cloud directly. The first successful account registration writes NVRankedV1, global scope, key season1. No Luau script, Studio API toggle or in-game HTTP setting is required. Do not edit that key from another server while the service is running.
4. Reference https://create.roblox.com/docs/cloud/guides/data-stores

## 4. Register Roblox login
1. In Creator Dashboard → Credentials → OAuth 2.0 Apps create NV Ranked with an ID-verified account. Use a confidential web app with a client secret. Save the client ID and secret privately.
2. Enable openid and profile. Add the exact redirect URL https://YOUR-SERVICE.onrender.com/callback using your actual hostname. Use the same hostname for all players.
3. Complete app details with your homepage, /privacy and /terms URLs and requested branding. Test in private mode with permitted accounts before submitting for public review.
4. Reference https://create.roblox.com/docs/cloud/auth/oauth2-registration

## 5. Configure Render
In Environment → Add Environment Variable add these individually, without quotes around values. Save and redeploy.

| Key | Value |
|---|---|
| PUBLIC_URL | Your HTTPS Render address without trailing slash |
| UNIVERSE_ID | 10798573852 |
| ROBLOX_API_KEY | Dedicated DataStore key |
| CLIENT_ID | OAuth client ID |
| CLIENT_SECRET | OAuth secret |
| CONTACT | Support email displayed publicly |
| GAMES_JSON | One-line JSON array as below |

Example only. Replace every placeholder with a real private server invitation from its game's Servers page. Make sure both players can join. Use a distinct URL per server. Never paste links into the public repo.

    [{"name":"NV Battles","link":"https://www.roblox.com/share?code=REPLACE1&type=Server"},{"name":"Second NV game","link":"https://www.roblox.com/share?code=REPLACE2&type=Server"}]

The draw chooses uniformly among game names with a free link, then a link for that game. A single link permits one active match. Links are reused after review. Roblox invitations can be saved or forwarded. Rotate them when needed. This site does not provision new servers, enforce in-game access or detect wins.

## 6. Verify and operate
1. Visit /ranked in two separate browser profiles with different permitted Roblox accounts. Sign in, queue both, check identical opponent pairing, game, link and 1 or 3 rounds. Play all displayed rounds. Mods determine the winner.
2. Sign in as 2341072508, 1861837970 or 3827806613. Open /moderation and refresh matches to load new ones. Enter both scores. Save score keeps the match live without applying RP. Finish match awards the win to the higher score and commits the two signed RP changes or placements. The Matches tab shows live scores and completed results. Players may need to sign in again to load their avatar. Void cancels without credit. On each player's fifth completed match select Bronze IV through Platinum I, starting at 0 RP. Earlier games count toward placement only.
3. After placement enter signed whole RP per player, e.g. 25 and -15. Every 100 promotes, negative balances relegate, Bronze I floors at zero. Nightmare carries all surplus with no gameplay cap. Manual changes use target division and RP after match closure. Results are final so verify winner before posting. Manual RP edits do not undo win counts.
4. Check /leaderboard and restart Render to verify storage. Sessions and waiting queues reset. Active matches, ranks and the last 500 results or adjustments persist. Re-link to resume. Queue requires the page to keep polling within 45 seconds. Moderator pages refresh manually to preserve form edits.
5. The eight icons are embedded in server.js. No separate icon files are required. Unranked covers five placements. Bronze, Silver, Gold, Platinum, Diamond and Emerald each share one PNG across I–IV. Nightmare begins at 2,400 total points and displays all excess RP. Existing total points are preserved and displayed using this ladder.
6. Troubleshooting: /health checks the process only. For DataStore 403 check universe, permissions, IP restrictions and key expiry. For login errors check exact URL, app access and OAuth credentials. For an empty draw check GAMES_JSON and unresolved matches.

## Operating limits
Small community, one writer only. All season data shares one cached entry with a 3.5 MB safety cutoff. Schedule deploys outside play and avoid overlapping writes during restarts. Stop service before external data edits or migrations. Back up the entry and migrate to partitioned storage before reaching the cutoff. Sign-ins are temporary sessions tied to stable Roblox IDs. Serve only over HTTPS. Review retention and handle deletion requests including history and active matches.
Render guide https://render.com/docs/web-services

