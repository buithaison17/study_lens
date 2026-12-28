package com.studylens.course.service;

import com.studylens.course.model.CourseDocumentMeta;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.springframework.stereotype.Component;

@Component
public class DocumentChunker {

    public static final int DEFAULT_CHUNK_SIZE = 6_000;
    public static final int DEFAULT_OVERLAP = 400;
    public static final int DEFAULT_MAX_CHUNKS = 12;

    private static final Pattern TOKEN_PATTERN = Pattern.compile("[\\p{L}\\p{N}]{2,}");
    private static final Set<String> STOP_WORDS = Set.of(
            "của", "và", "các", "những", "trong", "cho", "với", "là", "có", "không",
            "một", "được", "khi", "nào", "thế", "về", "từ", "này", "đó", "hãy",
            "cần", "làm", "chặng", "bài", "học", "ôn", "tập", "môn", "theo", "tại",
            "trên", "dưới", "giữa", "hay", "hoặc", "như", "để", "nếu", "thì", "vào",
            "ra", "lên", "xuống", "bằng", "cũng", "đã", "đang", "sẽ", "phần", "câu");

    public record DocumentChunk(String sourceName, int index, String content) {}

    public List<DocumentChunk> chunkDocuments(String syllabusText, List<CourseDocumentMeta> documents) {
        return chunkDocuments(syllabusText, documents, DEFAULT_CHUNK_SIZE, DEFAULT_OVERLAP, DEFAULT_MAX_CHUNKS);
    }

    public List<DocumentChunk> chunkDocuments(
            String syllabusText,
            List<CourseDocumentMeta> documents,
            int chunkSize,
            int overlap,
            int maxChunks) {
        int safeChunkSize = Math.max(200, chunkSize);
        int safeOverlap = Math.max(0, Math.min(overlap, safeChunkSize / 3));

        List<DocumentChunk> raw = new ArrayList<>();
        int nextIndex = 0;

        if (syllabusText != null && !syllabusText.isBlank()) {
            for (String part : splitText(syllabusText, safeChunkSize, safeOverlap)) {
                raw.add(new DocumentChunk("Đề cương môn học", nextIndex++, part));
            }
        }

        if (documents != null) {
            for (CourseDocumentMeta doc : documents) {
                if (doc == null || doc.getDeletedAt() != null) continue;
                if (doc.getExtractedText() == null || doc.getExtractedText().isBlank()) continue;
                String sourceName = (doc.getName() != null && !doc.getName().isBlank()) ? doc.getName() : "Tài liệu";
                for (String part : splitText(doc.getExtractedText(), safeChunkSize, safeOverlap)) {
                    raw.add(new DocumentChunk(sourceName, nextIndex++, part));
                }
            }
        }

        if (maxChunks <= 0 || raw.size() <= maxChunks) {
            return raw;
        }
        return evenlySample(raw, maxChunks);
    }

    public List<DocumentChunk> selectRelevantChunks(
            List<DocumentChunk> chunks,
            String query,
            int maxTotalChars) {
        if (chunks == null || chunks.isEmpty() || maxTotalChars <= 0) {
            return List.of();
        }

        List<String> queryTokens = tokenize(query);
        if (queryTokens.isEmpty()) {
            return selectEvenFallback(chunks, maxTotalChars);
        }

        int n = chunks.size();
        List<Map<String, Integer>> chunkTermFreqs = new ArrayList<>(n);
        Map<String, Integer> docFreq = new HashMap<>();

        for (DocumentChunk chunk : chunks) {
            Map<String, Integer> tf = new HashMap<>();
            for (String token : tokenize(chunk.content())) {
                tf.merge(token, 1, Integer::sum);
            }
            for (String token : tokenize(chunk.sourceName())) {
                tf.merge(token, 2, Integer::sum);
            }
            chunkTermFreqs.add(tf);
            for (String uniqueTerm : tf.keySet()) {
                docFreq.merge(uniqueTerm, 1, Integer::sum);
            }
        }

        Set<String> uniqueQueryTerms = new HashSet<>(queryTokens);
        List<String> bigrams = buildBigrams(queryTokens);

        List<ScoredChunk> scored = new ArrayList<>(n);
        double maxScore = 0.0;
        for (int i = 0; i < n; i++) {
            Map<String, Integer> tf = chunkTermFreqs.get(i);
            double score = 0.0;
            for (String term : uniqueQueryTerms) {
                Integer freq = tf.get(term);
                if (freq != null && freq > 0) {
                    int df = docFreq.getOrDefault(term, 1);
                    double idf = Math.log(1.0 + (double) n / (1.0 + df));
                    score += (1.0 + Math.log(freq)) * idf;
                }
            }
            if (!bigrams.isEmpty()) {
                String lowerContent = chunks.get(i).content().toLowerCase(Locale.ROOT);
                for (String bigram : bigrams) {
                    if (lowerContent.contains(bigram)) {
                        score += 1.5;
                    }
                }
            }
            if (score > maxScore) maxScore = score;
            scored.add(new ScoredChunk(i, chunks.get(i), score));
        }

        if (maxScore <= 0.0) {
            return selectEvenFallback(chunks, maxTotalChars);
        }

        scored.sort(Comparator.comparingDouble(ScoredChunk::score).reversed()
                .thenComparingInt(ScoredChunk::originalOrder));

        List<ScoredChunk> picked = new ArrayList<>();
        int usedChars = 0;
        for (ScoredChunk candidate : scored) {
            int len = candidate.chunk().content().length();
            if (!picked.isEmpty() && usedChars + len > maxTotalChars) {
                continue;
            }
            picked.add(candidate);
            usedChars += len;
        }

        picked.sort(Comparator.comparingInt(ScoredChunk::originalOrder));
        return picked.stream().map(ScoredChunk::chunk).toList();
    }

    private static List<String> splitText(String rawText, int chunkSize, int overlap) {
        String text = rawText.trim();
        if (text.isEmpty()) return List.of();
        if (text.length() <= chunkSize) return List.of(text);

        List<String> parts = new ArrayList<>();
        int len = text.length();
        int start = 0;

        while (start < len) {
            int end = Math.min(start + chunkSize, len);
            int splitPos = (end < len) ? findSplitPosition(text, start, end, chunkSize) : len;
            // Avoid creating a tiny orphan tail chunk when remaining text fits within overlap.
            if (splitPos < len && len - splitPos <= overlap) {
                splitPos = len;
            }

            String part = text.substring(start, splitPos).trim();
            if (!part.isEmpty()) {
                parts.add(part);
            }
            if (splitPos >= len) {
                break;
            }
            start = Math.max(start + 1, splitPos - overlap);
        }
        return parts;
    }

    private static int findSplitPosition(String text, int start, int end, int chunkSize) {
        int minSplit = start + (chunkSize / 2);

        int para = text.lastIndexOf("\n\n", end);
        if (para >= minSplit) return para;

        int newline = text.lastIndexOf('\n', end);
        if (newline >= minSplit) return newline;

        int space = text.lastIndexOf(' ', end);
        if (space >= minSplit) return space;

        return end;
    }

    private static List<DocumentChunk> evenlySample(List<DocumentChunk> chunks, int maxChunks) {
        if (maxChunks == 1) {
            return List.of(chunks.get(0));
        }
        int total = chunks.size();
        List<DocumentChunk> sampled = new ArrayList<>(maxChunks);
        for (int i = 0; i < maxChunks; i++) {
            int pickIdx = (int) Math.round(i * (double) (total - 1) / (maxChunks - 1));
            sampled.add(chunks.get(pickIdx));
        }
        return sampled;
    }

    private static List<DocumentChunk> selectEvenFallback(List<DocumentChunk> chunks, int maxTotalChars) {
        List<DocumentChunk> selected = new ArrayList<>();
        int usedChars = 0;
        for (DocumentChunk chunk : chunks) {
            int len = chunk.content().length();
            if (!selected.isEmpty() && usedChars + len > maxTotalChars) {
                break;
            }
            selected.add(chunk);
            usedChars += len;
        }
        return selected;
    }

    private static List<String> tokenize(String text) {
        if (text == null || text.isBlank()) return List.of();
        List<String> tokens = new ArrayList<>();
        Matcher matcher = TOKEN_PATTERN.matcher(text.toLowerCase(Locale.ROOT));
        while (matcher.find()) {
            String token = matcher.group();
            if (!STOP_WORDS.contains(token)) {
                tokens.add(token);
            }
        }
        return tokens;
    }

    private static List<String> buildBigrams(List<String> tokens) {
        if (tokens.size() < 2) return List.of();
        List<String> bigrams = new ArrayList<>(tokens.size() - 1);
        for (int i = 0; i < tokens.size() - 1; i++) {
            bigrams.add(tokens.get(i) + " " + tokens.get(i + 1));
        }
        return bigrams;
    }

    private record ScoredChunk(int originalOrder, DocumentChunk chunk, double score) {}
}
