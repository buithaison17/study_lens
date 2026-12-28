package com.studylens.course.service;

import static org.assertj.core.api.Assertions.assertThat;

import com.studylens.course.model.CourseDocumentMeta;
import com.studylens.course.service.DocumentChunker.DocumentChunk;
import java.time.Instant;
import java.util.List;
import org.junit.jupiter.api.Test;

class DocumentChunkerTest {

    private final DocumentChunker chunker = new DocumentChunker();

    @Test
    void splitsShortDocumentIntoSingleChunkAndSkipsSoftDeletedDocuments() {
        CourseDocumentMeta active = new CourseDocumentMeta(
                "doc_1", "g1", "chuong1.pdf", 100, "application/pdf", Instant.now(), "p", "Nội dung cung cầu cơ bản.");
        CourseDocumentMeta deleted = new CourseDocumentMeta(
                "doc_2", "g2", "old.pdf", 100, "application/pdf", Instant.now(), "p", "Nội dung cũ đã xóa.");
        deleted.setDeletedAt(Instant.now());

        List<DocumentChunk> chunks = chunker.chunkDocuments(null, List.of(active, deleted), 1000, 100, 12);

        assertThat(chunks).hasSize(1);
        assertThat(chunks.get(0).sourceName()).isEqualTo("chuong1.pdf");
        assertThat(chunks.get(0).content()).isEqualTo("Nội dung cung cầu cơ bản.");
    }

    @Test
    void splitsLongDocumentOnParagraphBoundariesWithOverlap() {
        String p1 = "Đoạn một về quy luật cầu. " + "A".repeat(300);
        String p2 = "Đoạn hai về độ co giãn giá. " + "B".repeat(300);
        String p3 = "Đoạn ba về cân bằng thị trường. " + "C".repeat(300);
        String text = p1 + "\n\n" + p2 + "\n\n" + p3;

        CourseDocumentMeta doc = new CourseDocumentMeta(
                "doc_long", "g1", "giao-trinh.pdf", 1000, "application/pdf", Instant.now(), "p", text);

        List<DocumentChunk> chunks = chunker.chunkDocuments(null, List.of(doc), 450, 60, 12);

        assertThat(chunks.size()).isGreaterThanOrEqualTo(3);
        assertThat(chunks.get(0).content()).startsWith("Đoạn một");
        assertThat(chunks.get(chunks.size() - 1).content()).endsWith("C".repeat(20));
        // Overlap ensures adjacent chunks share trailing context from previous chunk
        String tailOfFirst = chunks.get(0).content().substring(chunks.get(0).content().length() - 30);
        assertThat(chunks.get(1).content()).contains(tailOfFirst);
    }

    @Test
    void capsChunksByEvenlySamplingAcrossEntireDocument() {
        StringBuilder sb = new StringBuilder();
        for (int i = 1; i <= 20; i++) {
            sb.append("Chương ").append(i).append(": ").append("X".repeat(450)).append("\n\n");
        }
        CourseDocumentMeta doc = new CourseDocumentMeta(
                "doc_huge", "g1", "textbook.pdf", 20000, "application/pdf", Instant.now(), "p", sb.toString());

        List<DocumentChunk> chunks = chunker.chunkDocuments(null, List.of(doc), 500, 50, 6);

        assertThat(chunks).hasSize(6);
        assertThat(chunks.get(0).content()).contains("Chương 1:");
        assertThat(chunks.get(chunks.size() - 1).content()).contains("Chương 20:");
    }

    @Test
    void selectRelevantChunksRanksVietnameseKeywordsAndPreservesOriginalOrder() {
        List<DocumentChunk> chunks = List.of(
                new DocumentChunk("chuong1.pdf", 0, "Chương 1 giới thiệu lịch sử kinh tế học và các trường phái cổ điển. ".repeat(10)),
                new DocumentChunk("chuong2.pdf", 1, "Độ co giãn của cầu theo giá Ed đo lường phần trăm thay đổi lượng cầu khi giá biến động. ".repeat(10)),
                new DocumentChunk("chuong3.pdf", 2, "Cấu trúc thị trường độc quyền hoàn toàn và doanh thu cận biên MR bằng chi phí cận biên MC. ".repeat(10)),
                new DocumentChunk("chuong2.pdf", 3, "Phân loại độ co giãn: cầu co giãn nhiều khi |Ed| > 1, cầu ít co giãn khi |Ed| < 1 và tác động đến tổng doanh thu. ".repeat(10)));

        List<DocumentChunk> selected = chunker.selectRelevantChunks(
                chunks,
                "Độ co giãn của cầu theo giá và tổng doanh thu",
                2_600);

        assertThat(selected).hasSize(2);
        // Preserves original document order (index 1 before index 3)
        assertThat(selected.get(0).index()).isEqualTo(1);
        assertThat(selected.get(1).index()).isEqualTo(3);
    }

    @Test
    void selectRelevantChunksFallsBackWhenQueryHasNoMatches() {
        List<DocumentChunk> chunks = List.of(
                new DocumentChunk("doc.pdf", 0, "Nội dung phần mở đầu " + "A".repeat(400)),
                new DocumentChunk("doc.pdf", 1, "Nội dung phần giữa " + "B".repeat(400)),
                new DocumentChunk("doc.pdf", 2, "Nội dung phần kết " + "C".repeat(400)));

        List<DocumentChunk> selected = chunker.selectRelevantChunks(chunks, "từ khóa hoàn toàn không tồn tại xyz", 950);

        assertThat(selected).hasSize(2);
        assertThat(selected.get(0).index()).isEqualTo(0);
    }
}
