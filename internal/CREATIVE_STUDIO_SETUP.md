# Creative Studio setup

The private owner route is `/admin/creative-studio` and is linked from Bot HQ and Admin HQ.

## Image generation connection

The UI and protected Worker endpoint are included, but generation remains unavailable until the owner deliberately configures an OpenAI API key as a Cloudflare Worker secret named `OPENAI_API_KEY`.

In Cloudflare:
1. Open Workers & Pages.
2. Select the `paws-and-prizes` Worker.
3. Open Settings, then Variables and Secrets.
4. Add a Secret named `OPENAI_API_KEY` and paste the API key.
5. Save and redeploy the Worker.

Never put the key in browser code, GitHub files, or a public variable.

The studio sends one image request per button press using `gpt-image-2.5-flare`, low draft quality, WebP output and compression. Each generation is an API-billed action separate from a ChatGPT subscription. The Generate button stays disabled while the secret is missing. The endpoint does not generate automatically, and no image request is made until the owner presses Generate.

## Saving and publication

The owner can preview generated or uploaded images, then attach the selected WebP to an unpublished competition. The image is stored in D1 and served from a same-origin asset route. Published competitions are protected from this shortcut. Artwork is not published automatically; the normal owner review and publication workflow remains in place.

All people, prizes, competitions and financial activity in demo mode remain fictional. The creative studio does not create sales, winners or withdrawals.
