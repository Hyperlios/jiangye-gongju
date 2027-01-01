#!/bin/sh
# 把 Grok 出的原片压成网页用的循环短片：去音轨、24 帧、faststart。只在换素材时手动跑，不进构建。
# 用法：scripts/transcode.sh <原片目录>     需要 ffmpeg，可用 FFMPEG=/路径 指定。
set -eu
src=$1
out=$(dirname "$0")/../assets/video
ff=${FFMPEG:-ffmpeg}
mkdir -p "$out"

enc() { # 名字 宽 高 CRF 滤镜
  "$ff" -v error -y -i "$src/$1.mp4" \
    -filter_complex "[0:v:0]$5,fps=24,scale=$2:$3:flags=lanczos,setsar=1[v]" -map "[v]" -an -map_metadata -1 \
    -c:v libx264 -preset veryslow -profile:v high -pix_fmt yuv420p -crf "$4" -g 48 -movflags +faststart "$out/$1.mp4"
}
# 首尾对不上的两支：正着放完再倒着放回来，接缝处不跳。掐掉两端各一帧，免得停顿。
there_and_back() { echo "split[a][b];[b]reverse,trim=start_frame=1:end_frame=$1,setpts=PTS-STARTPTS[r];[a][r]concat=n=2:v=1"; }

enc host-idle 480 640 24 "$(there_and_back 144)"
enc host-tease 480 868 24 "trim=start_frame=3:end_frame=142,setpts=PTS-STARTPTS"
enc host-win 600 894 24 "trim=start_frame=2:end_frame=192,setpts=PTS-STARTPTS"
enc gallery-snap-heels 600 816 26 "$(there_and_back 192)"
