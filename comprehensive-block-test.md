# 포괄적 블록 타입 테스트

이 문서는 새로 구현된 모든 블록 타입을 테스트합니다.

## 기본 블록 타입

### 헤딩 테스트
# H1 헤딩
## H2 헤딩
### H3 헤딩

### 텍스트 블록
일반 단락 텍스트입니다.

**볼드 텍스트**와 *이탤릭 텍스트*, `코드 텍스트`를 포함합니다.

### 리스트 테스트
1. 첫 번째 번호 항목
2. 두 번째 번호 항목
   - 중첩된 불릿
   - 또 다른 불릿
3. 세 번째 번호 항목

- 불릿 항목 1
- 불릿 항목 2
  - 중첩 불릿 1
  - 중첩 불릿 2

### 체크박스 테스트
- [x] 완료된 작업
- [ ] 미완료 작업
- [x] 또 다른 완료 작업

## 코드 블록

```javascript
function testFunction() {
  console.log("JavaScript 코드 블록 테스트");
  return true;
}
```

```python
def test_function():
    print("Python 코드 블록 테스트")
    return True
```

## 인용문과 콜아웃

> 기본 인용문 테스트

> [info] 정보 콜아웃 테스트
> 이것은 정보 타입 콜아웃입니다.

> [warning] 경고 콜아웃 테스트
> 주의하세요!

:::tip
팁 콜아웃 테스트
유용한 정보입니다.
:::

## 새로운 블록 타입 테스트

### 수식 블록
$$E = mc^2$$

$$\int_{-\infty}^{\infty} e^{-x^2} dx = \sqrt{\pi}$$

### 비디오 파일
![비디오 테스트](https://example.com/test-video.mp4)
![YouTube 비디오](https://www.youtube.com/watch?v=dQw4w9WgXcQ)

### 오디오 파일
![오디오 테스트](https://example.com/test-audio.mp3)
![WAV 오디오](https://example.com/sound.wav)

### 파일 링크
[PDF 문서](https://example.com/document.pdf)
[Word 문서](https://example.com/document.docx)
[엑셀 파일](https://example.com/spreadsheet.xlsx)
[프레젠테이션](https://example.com/presentation.pptx)

### 북마크
[GitHub](https://github.com)
[Notion](https://www.notion.so)
[Google](https://www.google.com)

### 임베드 테스트
https://github.com/microsoft/vscode
https://www.figma.com/design-example
https://twitter.com/username/status/123456

## 테이블

| 헤더 1 | 헤더 2 | 헤더 3 |
|--------|--------|--------|
| 셀 1   | 셀 2   | 셀 3   |
| 데이터 A | 데이터 B | 데이터 C |

## 토글/접기 섹션

<details>
<summary>클릭하여 펼치기</summary>

이것은 숨겨진 내용입니다.
- 리스트 항목 1
- 리스트 항목 2

</details>

## 구분선

---

## 이미지

![테스트 이미지](https://via.placeholder.com/150)
![대체 텍스트가 있는 이미지](https://via.placeholder.com/300/blue)

---

**테스트 완료**