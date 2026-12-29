# MedEcho · Read a label with its source in view

[Open the Amplify preview](https://preview-erh5--medecho-label.amplify.app/) · [Walkthrough](docs/Walkthrough.md) · [Architecture](docs/Architecture.html) · [AWS Agent Toolkit build notes](docs/Amplify-Toolkit.md)

MedEcho is a bilingual packaging reader. English and Chinese OCR, source enlargement and a limited translation glossary run in the browser. A separate optional identifier lookup can contact an external service. Use fictional or nonpersonal images. Output may be inaccurate, including names, numbers, units, and warnings. The app is for inspecting printed text and does not offer medical advice.

## Try it

Open the preview in a current Chrome browser. Switch to English, choose **Try translation**, and click **Compare all lines**. Inspect a line, zoom into the source, then clear the image. This demo reads pixels from a fictional sample and needs no account or camera. The first visit may take longer while the reader downloads its models. Use HTTPS or localhost for live camera access.

## Reproduce the static build

Use a recent Node.js release with npm and a clean working directory. The OCR weights and fallback worker are already bundled. Run the following in the repository root.

    npm test
    node build.cjs
    node scripts/web19.cjs

Open the generated MedEcho-2.4.html for a local, standalone test in desktop Chrome. Serve the contents of hosted/ at a web root to reproduce the deployed architecture. For example, run the following command and open [localhost](http://127.0.0.1:8000/).

    python3 -m http.server 8000 --bind 127.0.0.1 --directory hosted

The public/ output is a compatibility layout. The Gen 3 preview was built from hosted/ using a prebuilt static archive. The deployment includes only 59 frontend assets. The browser downloads model shards on demand and checks their lengths and SHA-256 digests. No AWS credentials or server-side keys are needed to run this build. The optional local Mac bridge is separate from the web reader.

## Review boundaries

The first V2.4 evaluation used 147 public catalog products, including 62 Chinese and 85 English packages. Full reference names appeared on a primary OCR line in 60/62 and 16/85 respectively. Including visible review candidates raised English coverage to 21/85. The current revision reached 25/85 on the same images after changes informed by that test. Neither figure establishes performance on live phone cameras. No evaluation images, keys or personal data are included in this repository.

Original line evidence remains visible when readings differ. Possible cross-line names are not translated as a single instruction. A second pass can repeat the same mistake. Review the original packaging and use appropriate professional help with any medication decision.

## Code map

- app.js and mobile.js handle capture, review, source crops, layout checks, and the translation interface.
- camera.js checks consistency across consecutive views before offering a source frame.
- paddle.js runs browser OCR. scripts/web19.cjs produces model fragments and their loader.
- tests/ contains deterministic regression fixtures. See NOTICE.txt, LICENSE-OCR.txt, ort-license.txt and ThirdPartyNotices.txt for third-party notices.

The source archive omits generated builds and cloud account configuration. The large existing model bundle contributes most of its size.

## Licensing

Copyright 2026 franlock. Original MedEcho code is available under the [Apache License, Version 2.0](LICENSE). Bundled libraries, models and data retain their respective licenses. See [NOTICE.txt](NOTICE.txt) and the [third-party license files](third-party-licenses/).
