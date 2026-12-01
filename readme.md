# 철고 아카이브 (CWHS Archive)

VS Code에서렉 없이 쾌적하게 코드를 수정하고 관리할 수 있도록 역할별로 파일을 분리한 프로젝트 구조입니다.

## 파일 구조
- `index.html` : 웹페이지의 화면 구조 (HTML)
- `style.css` : 색상 팔레트(`:root`), 버튼, 카드 등 디자인 스타일시트 (CSS)
- `app.js` : 문제 출제, 채점, 오답 노트, 별표 노트, 백업 등 핵심 기능 (JavaScript)
- `questions.js` : 5개 과목(독서와 작문, 영어II, 역학과 에너지, 물질과 에너지, 세포와 물질대사) 총 2,000문항 데이터 (줄바꿈 정렬 완료)
- `vercel.json` / `.nojekyll` : Vercel 및 GitHub Pages 배포 설정 파일

## VS Code에서 수정 및 실행하는 방법
1. 본 압축 파일을 풀고 VS Code에서 **`파일(File) > 폴더 열기(Open Folder)`**로 해당 폴더를 엽니다.
2. 색상이나 디자인을 바꾸려면 `style.css`를, 화면 텍스트를 바꾸려면 `index.html`을, 문제를 수정하려면 `questions.js`를 편집 후 저장(`Ctrl + S`)합니다.
3. 폴더 안의 `index.html`을 더블클릭하거나 VS Code의 **Live Server** 확장 프로그램(`Go Live`)을 클릭하면 수정된 화면을 즉시 확인할 수 있습니다.
