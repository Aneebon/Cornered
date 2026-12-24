N=${1:-24}
for s in ${2:-0 1 2}; do node scene.mjs $s && ./bake s$s.in s$s.out $N && python3 enc.py $s && rm -f s$s.in s$s.out s$s.json; done
