# 교대근무 캘린더 (Appflow용 템플릿)

이 프로젝트는 **Vite + React + Capacitor**로 만든 아주 간단한 템플릿입니다.
Appflow에 올려서 **클릭 몇 번으로 APK**를 만들기 좋습니다.

## 폴더 업로드 방법 (GitHub 웹에서)
1. GitHub에서 새 저장소를 만듭니다. (예: `shift-calendar-appflow`)
2. 이 폴더의 파일들을 저장소에 업로드합니다. (웹의 **Add file → Upload files**)
3. 업로드 후 커밋(Commit changes) 버튼 클릭.

## Appflow에서 APK 빌드
1. https://ionic.io/appflow 가입 및 로그인
2. **New App** → **Connect** → GitHub 저장소 연결
3. **Builds** → **New build** → **Android** 선택 → **Debug** → **Start build**
4. 빌드가 끝나면 **APK 다운로드** 버튼이 생깁니다.

## 로컬 개발 (선택)
```bash
npm i
npm run dev
```

## Capacitor 설정 (참고)
- `capacitor.config.ts`에서 `appId`, `appName`, `webDir`가 설정되어 있습니다.
- Appflow는 자동으로 `npm run build`를 실행하여 `dist`를 만들고, 그걸 네이티브로 감싸 APK를 만듭니다.

## 알림
- 웹 탭이 켜져 있을 때 간단 팝업(alert)로 동작합니다.
- 실제 푸시 알림은 Appflow 빌드 후 네이티브 플러그인 연동이 필요합니다.
