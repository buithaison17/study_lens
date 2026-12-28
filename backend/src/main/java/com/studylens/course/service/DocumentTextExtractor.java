package com.studylens.course.service;

import com.studylens.common.config.AppProperties;
import com.studylens.course.exception.CourseErrorCode;
import com.studylens.course.exception.CourseException;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.Set;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.text.PDFTextStripper;
import org.apache.poi.xslf.usermodel.XMLSlideShow;
import org.apache.poi.xslf.usermodel.XSLFShape;
import org.apache.poi.xslf.usermodel.XSLFSlide;
import org.apache.poi.xslf.usermodel.XSLFTextShape;
import org.apache.poi.xwpf.extractor.XWPFWordExtractor;
import org.apache.poi.xwpf.usermodel.XWPFDocument;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

@Component
public class DocumentTextExtractor {

    private static final Set<String> SUPPORTED_EXTENSIONS = Set.of("pdf", "docx", "pptx", "txt", "md");
    private static final int DEFAULT_MAX_EXTRACTED_CHARS = 200_000;

    private final int maxExtractedChars;

    public DocumentTextExtractor(AppProperties properties) {
        this.maxExtractedChars = (properties.upload() != null && properties.upload().maxExtractedChars() > 0)
                ? properties.upload().maxExtractedChars()
                : DEFAULT_MAX_EXTRACTED_CHARS;
    }

    public boolean isSupportedFilename(String filename) {
        String ext = extractExtension(filename);
        return SUPPORTED_EXTENSIONS.contains(ext);
    }

    public String extractText(String filename, byte[] bytes) {
        String ext = extractExtension(filename);
        if (!SUPPORTED_EXTENSIONS.contains(ext)) {
            throw new CourseException(
                    CourseErrorCode.UNSUPPORTED_FILE_TYPE,
                    HttpStatus.BAD_REQUEST,
                    "Định dạng tệp chưa được hỗ trợ. Vui lòng tải lên PDF, DOCX, PPTX, TXT hoặc MD.");
        }

        try {
            String raw = switch (ext) {
                case "pdf" -> extractPdf(bytes);
                case "docx" -> extractDocx(bytes);
                case "pptx" -> extractPptx(bytes);
                default -> new String(bytes, StandardCharsets.UTF_8);
            };
            return normalizeAndTruncate(raw);
        } catch (IOException ex) {
            throw new CourseException(
                    CourseErrorCode.DOCUMENT_EXTRACTION_FAILED,
                    HttpStatus.UNPROCESSABLE_ENTITY,
                    "Không thể đọc nội dung tệp \"" + filename + "\". Tệp có thể bị hỏng hoặc đặt mật khẩu.");
        }
    }

    private String extractPdf(byte[] bytes) throws IOException {
        try (PDDocument document = Loader.loadPDF(bytes)) {
            PDFTextStripper stripper = new PDFTextStripper();
            return stripper.getText(document);
        }
    }

    private String extractDocx(byte[] bytes) throws IOException {
        try (XWPFDocument document = new XWPFDocument(new ByteArrayInputStream(bytes));
                XWPFWordExtractor extractor = new XWPFWordExtractor(document)) {
            return extractor.getText();
        }
    }

    private String extractPptx(byte[] bytes) throws IOException {
        StringBuilder sb = new StringBuilder();
        try (XMLSlideShow slideShow = new XMLSlideShow(new ByteArrayInputStream(bytes))) {
            int slideIdx = 1;
            for (XSLFSlide slide : slideShow.getSlides()) {
                sb.append("Slide ").append(slideIdx++).append(":\n");
                for (XSLFShape shape : slide.getShapes()) {
                    if (shape instanceof XSLFTextShape textShape && textShape.getText() != null) {
                        sb.append(textShape.getText().trim()).append('\n');
                    }
                }
                sb.append('\n');
            }
        }
        return sb.toString();
    }

    private String normalizeAndTruncate(String raw) {
        if (raw == null) return "";
        String normalized = raw.replace("\r\n", "\n")
                .replaceAll("[ \\t]+", " ")
                .replaceAll("\\n{3,}", "\n\n")
                .trim();
        if (normalized.length() <= maxExtractedChars) {
            return normalized;
        }
        return normalized.substring(0, maxExtractedChars);
    }

    public static String extractExtension(String filename) {
        if (filename == null) return "";
        int dot = filename.lastIndexOf('.');
        if (dot < 0 || dot == filename.length() - 1) return "";
        return filename.substring(dot + 1).toLowerCase(Locale.ROOT).trim();
    }
}
