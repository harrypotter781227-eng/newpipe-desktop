# References and preview media

## NewPipe

This independent interface was written from scratch, referencing the features and philosophy documented in [TeamNewPipe/NewPipe](https://github.com/TeamNewPipe/NewPipe). No Android or extractor code has been copied. It is not an official port or affiliated with Team NewPipe. NewPipe is a registered trademark; consult [the trademark policy](https://newpipe-ev.de/policy/trademark/) before public distribution or naming a release. The project code is offered under GPL-3.0-or-later.

## Playable sample

`public/sample.mp4` is the Big Buck Bunny excerpt from [mediaelement/mediaelement-files](https://github.com/mediaelement/mediaelement-files/blob/master/big_buck_bunny.mp4). Big Buck Bunny © 2008 Blender Foundation, distributed under Creative Commons Attribution 3.0. See https://peach.blender.org/about/ and https://creativecommons.org/licenses/by/3.0/ . The video is used as a clearly labeled playback demonstration; it is not the footage described in the illustrative video-card metadata.

## Preview photographs

The following photographs were retrieved using image search for this visual prototype and compressed to WebP. The source URLs below identify the retrieved references, not a grant of redistribution rights. Replace imagery or obtain and verify appropriate licenses before any public or commercial distribution. In the offline demo source, creator/channel names, view counts, titles, and other feed metadata are illustrative; they are not live results, endorsements, or links to actual videos. This statement does not apply to records fetched from live sources.

| Local image       | Retrieved source                                                                                                                                                                        |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| mountains.webp    | https://www.pinterest.com/ideas/dolomites-sunset/944994958260/                                                                                                                          |
| architecture.webp | https://archdaily.com/204312/forest-view-house-shinichi-ogawa-associates                                                                                                                |
| forest.webp       | https://unsplash.com/photos/aerial-view-of-forest-bordering-a-dark-lake-CcDQdKcwTFU                                                                                                     |
| desk.webp         | https://stockcake.com/i/cozy-desk-setup_881656_813548                                                                                                                                   |
| japan.webp        | https://unsplash.com/photos/a-night-scene-of-a-japanese-street-GEQQbFm2xpo                                                                                                              |
| earth.webp        | https://unsplash.com/s/photos/earth-from-space                                                                                                                                          |
| house.webp        | https://splitshire.com/images/modern-forest-house-in-concrete                                                                                                                           |
| alps.webp         | https://unsplash.com/photos/forest-and-mountain-range-landscape-in-in-eastern-dolomites-italy-europe-beautiful-nature-scenery-hiking-activity-and-scenic-travel-destination-cXgufUAfOMo |

Fonts: DM Sans and Manrope via Fontsource (SIL Open Font License). Icons: Lucide (ISC license).

## PeerTube integration and player

The provider was implemented against the public [PeerTube OpenAPI specification](https://github.com/Chocobozzz/PeerTube/blob/develop/support/doc/api/openapi.yaml). No PeerTube application code is bundled. TILvids and Framatube are independent third-party services, not sponsors or operators of this app. Live video metadata, thumbnails, and content remain subject to their creators' rights and licenses; displaying a record is not a license to redistribute its content.

HLS playback uses [hls.js](https://github.com/video-dev/hls.js), distributed under the Apache License 2.0. Its package license/notices are included in the dependency distribution. No WebTorrent or other P2P client is used.

## Optional YouTube extraction tools

YouTube integration references the documented CLI/JSON behavior of [yt-dlp](https://github.com/yt-dlp/yt-dlp) and the [Deno](https://github.com/denoland/deno) JavaScript runtime. No yt-dlp, EJS, Deno, NewPipeExtractor, or YouTube application code/binaries are bundled by this project. Users obtain and explicitly approve tools separately. These upstream projects/services are not sponsors and do not endorse this app.

yt-dlp source is distributed under the Unlicense with component exceptions; its official bundled executables may have different combined license terms, including GPLv3+ components. Consult the exact release's [license and third-party notices](https://github.com/yt-dlp/yt-dlp#license). Deno is MIT-licensed with third-party notices; consult the selected release's [license](https://github.com/denoland/deno/blob/main/LICENSE.md). The app's GPL does not replace upstream licenses or the rights/licenses of YouTube creators. Search metadata/thumbnails and playback do not grant content redistribution rights.
