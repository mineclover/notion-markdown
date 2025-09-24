---
title: "사용자 인증 시스템 기술 명세서"
document_type: "기술문서"
version: "1.2"
author: "이영희"
reviewers: ["김철수", "박민수"]
status: "승인됨"
created_date: "2024-09-15"
last_updated: "2024-09-24"
---

# 사용자 인증 시스템 기술 명세서

## 개요

JWT 기반의 안전한 사용자 인증 및 권한 관리 시스템을 구현합니다. OAuth 2.0 표준을 따르며, 다중 인증 방식을 지원합니다.

## 시스템 아키텍처

### 전체 구조
```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Frontend      │    │   API Gateway   │    │   Auth Service  │
│   (React)       │◄──►│   (Express)     │◄──►│   (Node.js)     │
└─────────────────┘    └─────────────────┘    └─────────────────┘
                                 │                        │
                                 ▼                        ▼
                        ┌─────────────────┐    ┌─────────────────┐
                        │   Rate Limiter  │    │   Database      │
                        │   (Redis)       │    │   (PostgreSQL)  │
                        └─────────────────┘    └─────────────────┘
```

## API 설계

### 인증 엔드포인트

#### 1. 사용자 등록
```http
POST /api/auth/register
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "securePassword123!",
  "name": "홍길동",
  "phone": "010-1234-5678"
}
```

**응답**:
```json
{
  "success": true,
  "data": {
    "userId": "uuid-v4",
    "email": "user@example.com",
    "name": "홍길동",
    "emailVerified": false
  },
  "message": "가입이 완료되었습니다. 이메일 인증을 진행해주세요."
}
```

#### 2. 로그인
```http
POST /api/auth/login
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "securePassword123!"
}
```

**응답**:
```json
{
  "success": true,
  "data": {
    "accessToken": "eyJhbGciOiJIUzI1NiIs...",
    "refreshToken": "eyJhbGciOiJIUzI1NiIs...",
    "user": {
      "id": "uuid-v4",
      "email": "user@example.com",
      "name": "홍길동",
      "role": "user"
    }
  }
}
```

### 토큰 관리

#### JWT 토큰 구조
```javascript
// Access Token (유효기간: 15분)
{
  "header": {
    "alg": "HS256",
    "typ": "JWT"
  },
  "payload": {
    "sub": "user-uuid",
    "email": "user@example.com",
    "role": "user",
    "iat": 1727139600,
    "exp": 1727140500
  }
}

// Refresh Token (유효기간: 30일)
{
  "sub": "user-uuid",
  "type": "refresh",
  "iat": 1727139600,
  "exp": 1729731600
}
```

## 데이터베이스 스키마

### Users 테이블
```sql
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    name VARCHAR(100) NOT NULL,
    phone VARCHAR(20),
    email_verified BOOLEAN DEFAULT FALSE,
    role VARCHAR(20) DEFAULT 'user',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    last_login TIMESTAMP,
    is_active BOOLEAN DEFAULT TRUE
);
```

### Refresh Tokens 테이블
```sql
CREATE TABLE refresh_tokens (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    token_hash VARCHAR(255) UNIQUE NOT NULL,
    expires_at TIMESTAMP NOT NULL,
    is_revoked BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

## 보안 요구사항

### 1. 비밀번호 정책
- **최소 길이**: 8자 이상
- **복잡성**: 대문자, 소문자, 숫자, 특수문자 각 1개 이상
- **해싱**: bcrypt (salt rounds: 12)
- **금지**: 일반적인 비밀번호, 개인정보 포함

### 2. 토큰 보안
- **Algorithm**: HMAC SHA256
- **Secret**: 환경변수로 관리 (32바이트 이상)
- **Storage**: httpOnly 쿠키 + localStorage 조합
- **Refresh**: 자동 갱신 (silent refresh)

### 3. Rate Limiting
```javascript
const rateLimitConfig = {
  login: {
    windowMs: 15 * 60 * 1000, // 15분
    max: 5, // 최대 5회 시도
    message: "너무 많은 로그인 시도입니다. 15분 후 다시 시도해주세요."
  },
  register: {
    windowMs: 60 * 60 * 1000, // 1시간
    max: 3, // 최대 3회 가입 시도
    message: "시간당 가입 시도 횟수를 초과했습니다."
  }
};
```

## 에러 처리

### 표준 에러 응답 형식
```json
{
  "success": false,
  "error": {
    "code": "INVALID_CREDENTIALS",
    "message": "이메일 또는 비밀번호가 올바르지 않습니다.",
    "details": {
      "field": "password",
      "reason": "password_mismatch"
    }
  },
  "timestamp": "2024-09-24T02:30:00.000Z"
}
```

### 에러 코드 정의
| 코드 | HTTP 상태 | 설명 |
|------|-----------|------|
| `INVALID_CREDENTIALS` | 401 | 로그인 정보 불일치 |
| `EMAIL_ALREADY_EXISTS` | 409 | 이미 존재하는 이메일 |
| `INVALID_TOKEN` | 401 | 유효하지 않은 토큰 |
| `TOKEN_EXPIRED` | 401 | 만료된 토큰 |
| `RATE_LIMIT_EXCEEDED` | 429 | 요청 한도 초과 |

## 구현 예시

### 미들웨어 구현
```javascript
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({
      success: false,
      error: {
        code: 'TOKEN_MISSING',
        message: '접근 토큰이 필요합니다.'
      }
    });
  }

  jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'INVALID_TOKEN',
          message: '유효하지 않은 토큰입니다.'
        }
      });
    }
    req.user = user;
    next();
  });
};
```

## 테스트 계획

### Unit Tests
- [ ] 비밀번호 해싱/검증
- [ ] JWT 토큰 생성/검증
- [ ] 입력 데이터 유효성 검사
- [ ] 에러 핸들링

### Integration Tests
- [ ] 사용자 등록 플로우
- [ ] 로그인/로그아웃 플로우
- [ ] 토큰 갱신 플로우
- [ ] 권한 검증 플로우

### Load Tests
- [ ] 동시 로그인 요청 처리 (목표: 1000 RPS)
- [ ] 토큰 검증 성능 (목표: 5000 RPS)

## 배포 및 모니터링

### 환경변수
```env
# JWT 설정
JWT_SECRET=your-super-secret-key-min-32-bytes
JWT_ACCESS_TOKEN_EXPIRY=15m
JWT_REFRESH_TOKEN_EXPIRY=30d

# 데이터베이스
DB_HOST=localhost
DB_PORT=5432
DB_NAME=auth_db
DB_USER=auth_user
DB_PASSWORD=secure_password

# Redis
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=redis_password
```

### 모니터링 지표
- 로그인 성공/실패율
- 토큰 갱신 요청 빈도
- API 응답 시간
- 에러 발생률

---

**버전 히스토리**
- v1.0 (2024-09-15): 초기 버전 작성
- v1.1 (2024-09-20): Rate limiting 추가
- v1.2 (2024-09-24): 에러 처리 개선, 테스트 계획 추가