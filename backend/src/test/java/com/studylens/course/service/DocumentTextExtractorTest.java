package com.studylens.course.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.studylens.common.config.AppProperties;
import com.studylens.course.exception.CourseErrorCode;
import com.studylens.course.exception.CourseException;
import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.List;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
import org.apache.poi.xwpf.usermodel.XWPFDocument;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

class DocumentTextExtractorTest {

    private static DocumentTextExtractor extractor(int maxChars) {
        AppProperties props = new AppProperties(
                new AppProperties.Cors(List.of("http://localhost:5173")),
                new AppProperties.Jwt("dGVzdC1zZWNyZXQta2V5LWZvci1zdHVkeWxlbnMtand0LXNlcnZpY2UtdGVzdHMtMjU2Yml0cw==", 900_000L, 604_800_000L),
                new AppProperties.Cookie("studylens_refresh_token", false, "Lax", ""),
                new AppProperties.Google(""),
                new AppProperties.PasswordReset(15L),
                new AppProperties.OpenAi("", "https://api.openai.com/v1", "gpt-5.4-mini", 60),
                new AppProperties.Upload(15_728_640L, maxChars));
        return new DocumentTextExtractor(props);
    }

    @Test
    void extractsTextFromPlainMarkdownAndTruncates() {
        DocumentTextExtractor ex = extractor(20);
        String text = ex.extractText("notes.md", "Chuong 1: Cung cau va can bang thi truong".getBytes(StandardCharsets.UTF_8));
        assertThat(text).hasSize(20);
        assertThat(text).startsWith("Chuong 1:");
    }

    @Test
    void extractsTextFromRealPdf() throws Exception {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        try (PDDocument doc = new PDDocument()) {
            PDPage page = new PDPage();
            doc.addPage(page);
            try (PDPageContentStream cs = new PDPageContentStream(doc, page)) {
                cs.beginText();
                cs.setFont(new PDType1Font(Standard14Fonts.FontName.HELVETICA), 12);
                cs.newLineAtOffset(50, 700);
                cs.showText("StudyLens Microeconomics Chapter 1");
                cs.endText();
            }
            doc.save(out);
        }

        String text = extractor(10_000).extractText("chapter1.pdf", out.toByteArray());
        assertThat(text).contains("StudyLens Microeconomics Chapter 1");
    }

    @Test
    void extractsTextFromRealDocx() throws Exception {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        try (XWPFDocument doc = new XWPFDocument()) {
            doc.createParagraph().createRun().setText("De cuong Giai tich 1");
            doc.write(out);
        }

        String text = extractor(10_000).extractText("syllabus.docx", out.toByteArray());
        assertThat(text).contains("De cuong Giai tich 1");
    }

    @Test
    void defaultMaxExtractedCharsSupportsLongDocumentsUpTo200k() {
        DocumentTextExtractor ex = extractor(0);
        String longText = "Nội dung ôn thi đại học. ".repeat(4_500); // ~112,500 chars
        String extracted = ex.extractText("textbook.txt", longText.getBytes(StandardCharsets.UTF_8));
        assertThat(extracted.length()).isGreaterThan(100_000);
    }

    @Test
    void rejectsUnsupportedExtension() {
        assertThatThrownBy(() -> extractor(10_000).extractText("archive.zip", new byte[] {1, 2, 3}))
                .isInstanceOf(CourseException.class)
                .satisfies(ex -> {
                    CourseException ce = (CourseException) ex;
                    assertThat(ce.getCode()).isEqualTo(CourseErrorCode.UNSUPPORTED_FILE_TYPE);
                    assertThat(ce.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST);
                });
    }
}
