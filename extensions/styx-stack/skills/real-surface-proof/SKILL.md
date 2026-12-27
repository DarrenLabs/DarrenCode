---
name: real-surface-proof
description: real-surface-proof skill from the StyxStack bundle.
---

# Real Surface Proof

## Name the gates first

- Write each gate with one real proof before you deliver.

- Treat a gate as unmet until its real proof passes.

- Run each gate on the real device, network, account and data.

- Treat launch as proof of launch only.

- Treat an internal request as local proof only.

- Treat a same-model test as proof the code runs only.

- List each gate as pass or pending with the proof seen.

- Label the delivery not complete while any gate is pending.

- State which proofs passed and which one is still missing when any proof is missing.

- Name the substitute in every report, such as a test photo, a gradient preview, a byte check, or a health check, so a pass cannot be read as a real surface pass.

- Hold any claim about live behavior until a check on the real surface covers that same behavior.

- Separate what a subagent reported from what you verified yourself.

- Say plainly when you could not re-run reported tests because the test runner is missing in your environment.

- Label such results as worker reported and unverified, and list what you did verify instead.

## Match the reference before you deliver

- Study the reference first and write down its format, layout, structure, wording, motion and element quality before you build or script anything.

- Name the dominant quality the reference is actually judged on, such as eye level realism, density, material, light, motion feel, or voice naturalness, and grade that quality separately from function, since working controls and passing checks do not raise a build whose dominant quality is far from the reference.

- Prove one hero scene or screen at the reference camera position, scale, and detail density before expanding to the full surface, and stop expanding when the hero proof still reads as a simplified stand in, because a bigger version of the wrong viewpoint or material system only makes a bigger miss.

- Capture the reference and your build at the same viewport, size, aspect ratio and state, place them side by side, and look at both yourself before you send anything.

- Compare element by element and list every visible difference you can see, then fix each one and capture again instead of sending a first draft for the user to spot the gaps.

- Add no unasked extras or substitutions, such as extra cuts, labels, elements, pages or formats the reference does not have.

- Match the exact format of the already posted or published version when that version is the reference, including aspect ratio, sound, framing and overlays.

- Draw proper editable lines that match the source geometry and labels for linework, diagrams and CAD, and never pass off extracted or traced shapes whose lines do not show correctly at delivery size.

- Carry an approved design through every child page and screen it touches, and check each one against the reference instead of checking the home page only.

- Compare script, hook, camera work and element quality against the reference before you render or post content, and hold work that reads rigid or cheap even when posting without asking was authorised.

- Write down the real world dimensions and proportions of the reference before you model a physical place or object, and check your scene against those dimensions instead of scaling it to fit the screen.

- List the reference elements one by one with their size, shape, material, and detail level, inspect how the reference itself is built when the user asks for that, and build each element to that list instead of placing simplified stand-ins.

- Compare your scene and the reference from the same camera position and distance, and hold delivery while the overall scale or any named element still reads smaller, simpler, or less detailed than the reference.

- Show the actual live build when the user asks to see an update, such as a capture of the live page or scene, and never send a cover image, a preview card, or a link preview in its place.

- Use the exact model, voice, or source the user named, and label any substitute by its real name and origin, since a community variant or a similar tool is not the named one.

- Send one short sample for an ear or eye check by the user before a full batch when voice or style quality decides the result, and check pauses, pacing, and naturalness in that sample instead of rendering the whole set first.

- Label the result not yet matching while any listed difference remains, name the residuals honestly, and iterate in the direction the user named without defending the previous attempt.

- Cap any overall grade or closeness claim at the dominant quality grade, state the honest gap against the reference in plain terms, and never offer promotion over the live surface while that gap remains large, keeping the experiment separate and the previous live version as the rollback.

- Verify named invariants that must never regress, such as existing calculators, data, or working flows, before and after any promotion, and report them separately from the visual verdict.

## Prove a deployed page in a real browser

- Treat served bytes as proof of deploy only and never as proof of what a visitor sees.

- Treat widget tests and golden tests as proof of layout code only and never as proof of live camera behavior.

- Compare served bytes against the build you verified locally before you claim anything about what a visitor sees.

- Check that JavaScript executed in the browser by confirming an interactive element responds or a dynamic value appears.

- Capture a visible render of the live URL before you report the page as seen live.

- Take two captures of live video at least five seconds apart and require the frames to differ and any timestamp overlay to advance.

- Interact with a 3D or interactive scene by dragging, rotating, or tapping and require the before and after captures to differ.

- Force one fresh frame after an async asset loads and require the asset to appear in that frame, not only in the scene graph.

- Treat a paused render loop as a render failure when an asset loads after the loop stops and no new frame draws it.

- Label headless and software renderer screenshots as software renders and never present them as proof of real GPU appearance.

- Do not claim photoreal quality, readable facade detail, or night lighting from a software render alone.

- Re-check detail, lighting, and video playback in a real browser on real GPU before you report them as seen.

- Retry a failed live render check in a fresh browser window before you conclude the site itself failed.

- Name a browser environment failure as an environment failure when a live page loads unstyled or JavaScript does not execute.

- Hold any live seen claim until the visual proof exists and report the deploy as byte verified but render unseen until then.

- Do not upgrade a widget test pass, a screenshot of a test image, or a build success into a claim that the camera works on a phone.

- Check the Render deployment status for the service before you check the live URL.

- Treat a push as the start of a deploy, not as a live release, since the old build keeps serving until the new one finishes.

- Tell the user the deploy is pending when the new build has not finished, and keep checking instead of reporting it live.

- Request the health endpoint with a timeout of at least 90 seconds on the free tier.

- Treat an empty response inside 60 seconds as an inconclusive cold start, not as proof the service is down.

- Retry once after a pause before you report an outage, and say how long you waited.

- Compare what the live URL serves against the commit you pushed.

- Look for a version marker, a commit hash, or a changed string from the new build.

- Report the deploy as pending when the live site still shows the old build.

- Send no POST from the sandbox to a *.onrender.com address when you need a live action or a live generate.

- Treat an empty sandbox POST result to that host as an environment block, not as proof the service failed.

- Prove a live POST action through a real browser task instead, and check the result the browser returns.

- Use a write channel outside that host for a bridge or a callback, such as a gist the target can read, when the sandbox must hand work to a hosted service.

- Keep GET checks for health and served build, since GETs still work from the sandbox.

- Retest a sandbox POST before you rely on it again after the environment changes, and keep the browser route until that retest passes.

## Prove native camera behavior on a real device

- Compare the preview shape with the camera sensor shape before you claim an aspect ratio works.

- Crop the preview to the chosen aspect with a centre crop and never stretch the live feed to fill a box.

- Check portrait previews with the portrait aspect and not with its inverse, since an inverted aspect squeezes the image.

- Verify tall ratios and full screen ratios as centre crops with capped height and no overflow.

- Apply blur, tint, and filter effects to the layer that holds the live camera feed itself and not only to a widget drawn above it.

- Check that a blur meant for the preview softens the live feed while user interface elements drawn above it stay sharp.

- Verify that a mode change changes the capture path itself, so a video mode records video and a photo mode captures a photo, and not only the label or the filter shown.

- Verify that a saved capture keeps the chosen aspect, since a preview crop that never reaches the saved file is not a working aspect change.

- List preview shape, capture crop, effect on the live feed, recording path, and torch behavior separately, with a pass or a pending state for each one.

- State device check pending when no real phone check exists and report the build as test verified but device unseen until then.

## Verify the source document, not a page summary

- Download the source document itself before you assert a date, a time, a venue, or any other fact the document decides.

- Treat a web page read or a summary of the document as a lead only, and label it as a page read until the download succeeds.

- Say plainly when a download fails and how many times it failed, and stop asserting the fact instead of repeating the page reading.

- Check the weekday against the date with a verified date check, check the venue and institution against the record, and check the date range against the present before you report a schedule.

- Treat any mismatch in weekday, venue, institution, or date range as a stop signal, and re-check the live source before you report again.

- Own the gap plainly in the same turn when a live check proves an earlier date wrong, and fix the prepared material from the corrected source before you report again.

## Prove a delivered build is the latest and installs as promised

- Check the live merged branch, open and test branches, and newest built artifact in the same turn before you call any build the latest, and never answer that question from an earlier delivery or from memory.

- Name the branch or commit, version name, version code, and build type for every candidate build when more than one candidate exists.

- Say plainly that no single build has everything when the merged build and a test build each contain changes the other lacks, list what each one includes and misses, recommend the one to install, and name the merge and version bump needed to make one latest build.

- Verify the package identity and signing certificate of the delivered artifact against the installed or current build before you promise that it installs over that build or alongside it, since the same name and icon prove neither.

- Check that the version code is higher than the installed build before you promise an upgrade in place, and flag a delivered build whose version is lower than a test build the user already has.

- State the uninstall and data consequence only from the verified package identity, signing certificate, and version code, and label the install behavior unverified when any of those checks is missing.

- Verify that the download link you send points at the exact artifact you checked, by reading back its version or file identity after upload, since a stale link to an older build reads as the latest until the user installs it.

- Inventory the open pull requests and unmerged fix branches that affect installability or the features the user asked for before you call a build latest or stable, and name each one as merged into the candidate, still open, or superseded, since the newest merged build can still lack the fix that makes it installable.

- Inspect the delivered artifact manifest itself before you promise it installs, and list the sensitive declarations it carries, such as an accessibility service, a notification listener, device admin, overlay access, or restricted permissions that an installer guard or Play Protect can hard block.

- Compare that manifest against the last known blocked build and against the fix branch when either exists, and treat a candidate that still carries the blocked declaration as not installable even when its branch, version, signing, and link all check out.

- Send no installer blocked build as the latest or the keep build without a plain warning on the same message, and when the fix sits in an open pull request or a test build, say there is no installable latest yet and name the merge and rebuild that would produce one.

- Report a clean manifest as no known hard block declaration found and keep the phone install as a pending gate until the user installs it, since a manifest read cannot prove the installer on their device will accept the build.

- Put these checks in every delegate and scheduled build brief that delivers an installable artifact, with the candidate builds, their included changes, the open pull request inventory, and the artifact manifest read back named, because a brief that only asks for the latest build returns whichever artifact was built last.

## Prove a published package is live on the registry

- List every package with its repo version beside the registry latest tag in the same check, and call a package updated only when the registry latest equals the repo version for that package.

- Treat a merged version bump, a green workflow, an accepted publish, a staged version, and a version appearing in the registry version list as separate states, and never report any of them as live while the latest tag still points at the older version.

- Read the saved trusted publisher entry field by field before you dispatch a publish or tell the user to delete and re-add it, checking the owner and repository spelling and letter case exactly, the workflow filename only with no folder path, the environment field left blank unless the workflow declares that exact environment, and each allowed action box such as publish and dist-tag, since one wrong letter or one unchecked box can reject or stage every publish.

- Compare that entry against the actual workflow file name, its `id-token: write` permission, its publish command and tag flags, and the repository field in the package file, and check that no leftover token setting in the workflow overrides trusted publishing.

- Check whether an entry exists at all, whether account two factor authentication is configured, and whether your signed in session is verified at the level write actions require before you name the blocker, since an absent entry, missing two factor setup, and a session verified only by an email code each need a different fix and a discarded form proves none of them by itself.

- Work out how the last successful publish actually landed and what changed since, such as a staged approval while the user was signed in or a token that has since been deleted, before you say publishing cannot be done, and try the other sign in routes the page offers before repeating a security key step a cloud browser cannot complete.

- Never weaken account security to clear a publish gate, so do not delete a security key, turn off two factor authentication, or create a bypass token, and name the one user step with the exact field values when only a key verified session can save the entry.

- Stop after an identity exchange rejection such as a not found or login required error, read the saved entry and the exact workflow log line, and dispatch again only after a named field changed, never as an unchanged retry and never by asking the user to redo the entry blind.

- Check the staged packages page, the trusted publisher validation status, and its validation deadline when a publish is accepted but not live, and report an invisible staged version as staged with no approve step available instead of inventing one.

- Diagnose why the latest tag is not moving before you bump the version again, checking the dist-tag permission, any explicit tag flag in the publish command, validation timing, and registry lag, and bump only when a staged version blocks reuse of that version number and the cause is fixed.

- Verify the result on the registry itself after the workflow ends, reading the latest tag and the version list and doing a clean install or equivalent read back of the published package, and keep rechecking past the workflow verify loop since the registry can surface a version well after that loop gives up.

- Tell the user not to update until the latest tag flips when a version is accepted, staged, or still processing, and report that state with the old and new version numbers instead of a done claim.

- Put the repo versus registry versions, the exact trusted publisher fields, the staged and validation state, and the registry read back in every delegate and scheduled publish brief, because a brief that only asks to publish returns a workflow result that may never have gone live.

## Available connectors

- Use `muse.connector_search` to find other connectors and `muse.skill_search` to find related skills.

- If nothing here fits, look on the web for a maintained API or MCP server and set it up with [Custom Connectors and MCPs](/opt/muse/skills/custom-connector-setup/SKILL.md), or build a custom connector.

## Alternatives for better results

- Ask the user to open the live URL and confirm the moving render when your browser environment cannot run JavaScript.

- Ask the user to run a short phone checklist for preview shape, capture crop, effect on the live feed, and recording path when a real device is not available to the agent.

- Use a locally verified build plus a served byte check as the interim report while the live render proof is still pending.

- Use crop math on a test image as interim evidence for the crop logic while the device check for the live camera feed stays pending.

- Check the deployment log when health stays inconclusive, since a failed build explains a stale site.

- Ask the user for the expected live change when no version marker exists, so you have one string to look for.

- Ask the user to run a gate you cannot run yourself.
