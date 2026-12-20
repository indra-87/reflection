#!/bin/sh
# 배포 전에 실행: 브라우저가 예전 파일을 쓰지 않도록 파일 주소에 버전을 붙입니다.
v=$(date +%y%m%d%H%M)
sed -i -E "s#(assets/[a-z]+\.(js|css)|config\.js)(\?v=[0-9]+)?\"#\1?v=$v\"#g" index.html council.html
grep -o 'v=[0-9]*' index.html | head -1
