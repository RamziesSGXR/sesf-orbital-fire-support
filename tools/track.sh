#!/bin/sh
# Prepares a recording for music/: cuts it, evens out its loudness and saves it small. Needs ffmpeg.
# Usage: tools/track.sh in.mp3 music/name.mp3 FROM TO [LUFS] [NOTE]     (FROM and TO in seconds; LUFS -18, or -21 for the quiet track)
set -e
in=$1; out=$2; from=$3; to=$4; lufs=${5:--18}; note=${6:-CC BY 4.0}
have=$(ffmpeg -hide_banner -nostats -ss "$from" -to "$to" -i "$in" -af ebur128 -f null - 2>&1 | awk '/^ +I:/{i=$2}END{print i}')
gain=$(awk "BEGIN{print $lufs - ($have)}"); len=$(awk "BEGIN{print $to - $from}")
ffmpeg -v error -y -ss "$from" -to "$to" -i "$in" -map 0:a -map_metadata 0 -metadata comment="$note. Shortened and re-encoded." \
  -af "volume=${gain}dB,alimiter=limit=0.95:level=0,afade=t=in:d=0.3,afade=t=out:st=$(awk "BEGIN{print $len - 1}"):d=1" -ar 44100 -ac 2 -b:a 96k "$out"
echo "$out: ${len}s, ${gain} dB, $(wc -c < "$out") bytes"
