# PMS (HANA SFA)

버그 리포트 및 WBS 작업 관리 Spring Boot 웹 애플리케이션입니다.

## 요구 사항

- Windows 10/11
- PowerShell
- 인터넷 연결 (최초 실행 시 JDK/Maven/의존성 다운로드)

JDK와 Maven은 스크립트가 프로젝트 `.tools` 폴더에 자동 설치합니다.

## 빠른 시작

PowerShell에서 프로젝트 루트로 이동한 뒤:

```powershell
# 1) 환경 준비 (JDK 17 + Maven 자동 설치)
.\scripts\setup-local.ps1

# 2) 서버 실행
.\scripts\run-local.ps1
```

브라우저에서 [http://localhost:8080](http://localhost:8080) 접속

## 프로젝트 구조

```
PMS-main/
├── pom.xml                 # Maven 빌드 설정
├── mvnw.cmd                # Maven Wrapper (선택)
├── scripts/
│   ├── setup-local.ps1     # JDK/Maven 설치
│   └── run-local.ps1       # 서버 실행
├── .tools/                 # 자동 설치된 JDK/Maven (git 제외)
├── data/                   # 앱 데이터 (JSON, 이미지)
└── src/main/
    ├── java/               # Spring Boot 백엔드
    └── resources/static/   # 프론트엔드 (HTML/CSS/JS)
```

## 데이터 저장 위치

앱 데이터는 프로젝트 루트의 `./data` 폴더에 저장됩니다.

- `./data/bugReport/` — 버그 리포트 JSON 및 캡처 이미지
- `./data/wbs/` — WBS 작업 목록 JSON 및 이미지

서버를 재시작해도 데이터가 유지됩니다.

## 수동 실행 (이미 JDK/Maven이 있는 경우)

```powershell
$env:JAVA_HOME = "C:\path\to\jdk-17"
$env:MAVEN_HOME = "C:\path\to\maven"
$env:SPRING_PROFILES_ACTIVE = "local"
mvn spring-boot:run "-Dspring-boot.run.profiles=local"
```

## 회사 네트워크 / SSL 인증서 오류

Maven 의존성 다운로드 시 SSL 인증서 오류가 나면 `.mvn/jvm.config`에 우회 설정이 포함되어 있습니다.

그래도 실패하면 관리자에게 문의하거나, 아래 스크립트로 Windows 루트 인증서를 Java에 등록할 수 있습니다.

```powershell
.\scripts\import-windows-certs.ps1 -JavaHome ".\.tools\jdk-17"
```

## 문제 해결

### 포트 8080 사용 중

`src/main/resources/application.properties`에서 `server.port` 값을 변경하세요.

### `JAVA_HOME not found`

```powershell
.\scripts\setup-local.ps1
```

### Maven 빌드 실패

```powershell
.\scripts\setup-local.ps1
mvn clean compile
```

## 주요 기능

- 버그 리포트 등록/현황판/통계/엑셀 다운로드
- WBS 작업 관리/엑셀 업로드·다운로드/통계
- 역할별 메뉴 (테스터, 개발자, 관리자)
