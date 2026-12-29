# MedEcho 2.4 | AWS Amplify build evidence

[Open the live Amplify preview](https://preview-erh5--medecho-label.amplify.app/)

## Installed skill

On 29 December 2026 we used the [AWS CLI installation inventory](https://docs.aws.amazon.com/cli/latest/reference/agent-toolkit/list-installed-skills.html) to check the build environment. This command lists skills installed through the AWS Agent Toolkit.

```sh
aws agent-toolkit list-installed-skills --agent universal --output json --no-sign-request
```

The command exited with code 0. The local path has been shortened to the skill directory.

```json
{
  "skills": [
    {
      "agent": "Universal (Codex, Devin, Gemini CLI, OpenCode, Windsurf)",
      "name": "aws-amplify",
      "path": "aws-amplify/SKILL.md"
    }
  ]
}
```

Local skill metadata reported `v3`. The installed `SKILL.md` had SHA-256 `14ff3d0279a0b3cd783ef6f13881cd97fbfe05a9ff7fe2bf0679a6974cfff551`. This matches the skill recorded when we revised the hosting build.

## How the skill changed the build

In version 0.8.1 we applied the skill’s Amplify Hosting guidance to separate browser files from source code, private test photos and logs. The build specification added two checks before the static build.

```sh
node tests/language.cjs
node tests/intervals.cjs
node build.cjs
node scripts/assert-public.cjs
```

The build exported only the approved files in `public/`. The final check rejected unexpected files and symbolic links. The earlier build check ran locally.

For version 2.4 we built the browser files locally, then ran `node scripts/web19.cjs` to prepare the hosted assets. This second step split the model data into downloadable parts. We packaged the contents of `hosted/` and used AWS Amplify Gen 3 to deploy that prebuilt archive to **preview**. The historical deployment command is shown below.

```sh
aws amplifygen3 deploy --prebuilt MedEcho-2.4-Amplify.zip -e preview
```

## What we verified

| Check on 29 December 2026 | Recorded outcome |
| --- | --- |
| Deployment | Amplify reported success and HTTP 200 at the preview URL. |
| Release integrity | All 59 hosted files matched the release manifest. |
| Browser checks | The English preload and cache reload checks passed. At a 375-pixel viewport, the test opened two source crops and cleared the photo. |
| Local synthetic regression | 4,395 of 4,399 assertions passed. The four mismatches were also present in version 2.2. These counts measure software checks. Label accuracy is evaluated separately. |

The hosted archive was 42,301,434 bytes. Its SHA-256 was `4be8326b77a04b3f1be12f5cdb9be641b13ec0f8c53ac490f9f8147d8c8d6c04`.

## Scope

The approved release covered the Amplify preview. Production promotion, repository publication and contest submission were outside that release. A read-only Amplify Gen 3 application query returned no plan or tier field. We have not established the hosting plan, account charges or contest eligibility.
