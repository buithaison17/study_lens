package com.studylens.course.service;

import static org.assertj.core.api.Assertions.assertThat;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.studylens.common.config.AppProperties;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;

class RestOpenAiClientTest {

  private static final ObjectMapper MAPPER = new ObjectMapper();
  private HttpServer server;

  @AfterEach
  void tearDown() {
    if (server != null) {
      server.stop(0);
      server = null;
    }
  }

  @Test
  void extractOutputTextSupportsResponsesApiAndChatCompletionsEnvelopes() throws Exception {
    JsonNode responsesTopLevel = MAPPER.readTree("""
        {"output_text": "Hello from output_text"}
        """);
    assertThat(RestOpenAiClient.extractOutputText(responsesTopLevel))
        .isEqualTo("Hello from output_text");

    JsonNode responsesOutputArray = MAPPER.readTree("""
        {
          "output": [
            {
              "type": "message",
              "content": [
                {"type": "output_text", "text": "Hello from output array"}
              ]
            }
          ]
        }
        """);
    assertThat(RestOpenAiClient.extractOutputText(responsesOutputArray))
        .isEqualTo("Hello from output array");

    JsonNode chatCompletion = MAPPER.readTree("""
        {
          "id": "chatcmpl-123",
          "object": "chat.completion",
          "choices": [
            {
              "index": 0,
              "message": {
                "role": "assistant",
                "content": "{\\"summary\\": \\"OK\\", \\"stages\\": []}"
              }
            }
          ]
        }
        """);
    assertThat(RestOpenAiClient.extractOutputText(chatCompletion))
        .isEqualTo("{\"summary\": \"OK\", \"stages\": []}");

    JsonNode chatCompletionMultipart = MAPPER.readTree("""
        {
          "choices": [
            {
              "message": {
                "role": "assistant",
                "content": [
                  {"type": "text", "text": "Part 1 "},
                  {"type": "text", "text": "Part 2"}
                ]
              }
            }
          ]
        }
        """);
    assertThat(RestOpenAiClient.extractOutputText(chatCompletionMultipart))
        .isEqualTo("Part 1 Part 2");
  }

  @Test
  void generateStructuredJsonUnwrapsMarkdownFencesAndSendsSchemaAndStreamFalse() throws Exception {
    AtomicReference<String> capturedBody = new AtomicReference<>();
    String baseUrl = startMockServer(
        capturedBody,
        """
            {
              "id": "chatcmpl-test",
              "object": "chat.completion",
              "choices": [
                {
                  "index": 0,
                  "message": {
                    "role": "assistant",
                    "content": "```json\\n{\\"summary\\": \\"Lo trinh\\", \\"stages\\": [{\\"title\\": \\"Chang 1\\"}]}\\n```"
                  }
                }
              ]
            }
            """);

    RestOpenAiClient client = new RestOpenAiClient(buildProps(baseUrl));
    Map<String, Object> schema = Map.of(
        "type", "object",
        "properties", Map.of("summary", Map.of("type", "string")),
        "required", List.of("summary"),
        "additionalProperties", false);

    String json = client.generateStructuredJson(
        "Bạn là giảng viên.",
        "Tạo lộ trình",
        "StudyRoadmap",
        schema);

    JsonNode parsedResult = MAPPER.readTree(json);
    assertThat(parsedResult.path("summary").asText()).isEqualTo("Lo trinh");
    assertThat(parsedResult.path("stages").get(0).path("title").asText()).isEqualTo("Chang 1");

    JsonNode sentPayload = MAPPER.readTree(capturedBody.get());
    assertThat(sentPayload.path("stream").asBoolean()).isFalse();
    assertThat(sentPayload.path("text").path("format").path("type").asText()).isEqualTo("json_schema");
    assertThat(sentPayload.path("input").get(0).path("content").asText())
        .contains("additionalProperties")
        .contains("summary");
  }

  @Test
  void generateTextHandlesChatCompletionResponseAndSendsStreamFalse() throws Exception {
    AtomicReference<String> capturedBody = new AtomicReference<>();
    String baseUrl = startMockServer(
        capturedBody,
        """
            {
              "object": "chat.completion",
              "choices": [
                {
                  "message": {
                    "role": "assistant",
                    "content": "Xin chào từ trợ giảng AI."
                  }
                }
              ]
            }
            """);

    RestOpenAiClient client = new RestOpenAiClient(buildProps(baseUrl));
    String reply = client.generateText("System prompt", List.of(Map.of("role", "user", "content", "Hi")));

    assertThat(reply).isEqualTo("Xin chào từ trợ giảng AI.");
    JsonNode sentPayload = MAPPER.readTree(capturedBody.get());
    assertThat(sentPayload.path("stream").asBoolean()).isFalse();
  }

  @Test
  void unwrapJsonIgnoresEchoedUserRequestContainingBracesAndExtractsValidJson() throws Exception {
    String raw = """
        <USER_REQUEST>Môn học: NestJS. Tài liệu:
        @Module({ imports: [DatabaseModule], controllers: [AppController] })
        export class AppModule {}
        </USER_REQUEST>

        ```json
        {"sections": [{"heading": "1. AppModule và kiến trúc module"}]}
        ```
        """;

    String extracted = RestOpenAiClient.unwrapJson(raw);
    JsonNode parsed = MAPPER.readTree(extracted);
    assertThat(parsed.path("sections").get(0).path("heading").asText())
        .isEqualTo("1. AppModule và kiến trúc module");
  }

  @Test
  void unwrapJsonHandlesThinkBlockAndProseBracesBeforeJson() throws Exception {
    String raw = """
        <thought>Sẽ giải thích cú pháp {decorators} trước khi tạo JSON.</thought>
        Đây là JSON cho phần {module}:
        {"summary": "OK", "stages": []}
        """;

    String extracted = RestOpenAiClient.unwrapJson(raw);
    JsonNode parsed = MAPPER.readTree(extracted);
    assertThat(parsed.path("summary").asText()).isEqualTo("OK");
  }

  @Test
  void generateTextStripsEchoedUserRequestTags() throws Exception {
    AtomicReference<String> capturedBody = new AtomicReference<>();
    String baseUrl = startMockServer(
        capturedBody,
        """
            {
              "object": "chat.completion",
              "choices": [
                {
                  "message": {
                    "role": "assistant",
                    "content": "<USER_REQUEST>Hi</USER_REQUEST>\\n\\nXin chào bạn!"
                  }
                }
              ]
            }
            """);

    RestOpenAiClient client = new RestOpenAiClient(buildProps(baseUrl));
    String reply = client.generateText("System prompt", List.of(Map.of("role", "user", "content", "Hi")));

    assertThat(reply).isEqualTo("Xin chào bạn!");
  }

    @Test
    void callsChatCompletionsDirectlyWhenBaseUrlEndsWithChat() throws Exception {
        AtomicReference<String> capturedBody = new AtomicReference<>();
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/api/v1/chat/completions", exchange -> {
            capturedBody.set(new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
            byte[] respBytes = """
                    {
                      "object": "chat.completion",
                      "choices": [
                        {
                          "message": {
                            "role": "assistant",
                            "content": "{\\"summary\\": \\"Phan tich xong\\"}"
                          }
                        }
                      ]
                    }
                    """.getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().set("Content-Type", "application/json");
            exchange.sendResponseHeaders(200, respBytes.length);
            exchange.getResponseBody().write(respBytes);
            exchange.close();
        });
        server.start();
        String baseUrl = "http://127.0.0.1:" + server.getAddress().getPort() + "/api/v1/chat";

        RestOpenAiClient client = new RestOpenAiClient(buildProps(baseUrl));
        String json = client.generateStructuredJson(
                "System",
                "User",
                "QuizWeaknessAnalysis",
                Map.of("type", "object", "properties", Map.of("summary", Map.of("type", "string"))));

        assertThat(MAPPER.readTree(json).path("summary").asText()).isEqualTo("Phan tich xong");
        JsonNode sent = MAPPER.readTree(capturedBody.get());
        assertThat(sent.has("messages")).isTrue();
        assertThat(sent.has("input")).isFalse();
        assertThat(sent.path("stream").asBoolean()).isFalse();
    }

    @Test
    void fallsBackToChatCompletionsWhenResponsesReturns404() throws Exception {
        AtomicReference<String> capturedBody = new AtomicReference<>();
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/v1/responses", exchange -> {
            exchange.sendResponseHeaders(404, -1);
            exchange.close();
        });
        server.createContext("/v1/chat/completions", exchange -> {
            capturedBody.set(new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
            byte[] respBytes = """
                    {
                      "object": "chat.completion",
                      "choices": [
                        {
                          "message": {
                            "role": "assistant",
                            "content": "Fallback OK"
                          }
                        }
                      ]
                    }
                    """.getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().set("Content-Type", "application/json");
            exchange.sendResponseHeaders(200, respBytes.length);
            exchange.getResponseBody().write(respBytes);
            exchange.close();
        });
        server.start();
        String baseUrl = "http://127.0.0.1:" + server.getAddress().getPort() + "/v1";

        RestOpenAiClient client = new RestOpenAiClient(buildProps(baseUrl));
        String reply = client.generateText("System", List.of(Map.of("role", "user", "content", "Ping")));

        assertThat(reply).isEqualTo("Fallback OK");
        assertThat(MAPPER.readTree(capturedBody.get()).has("messages")).isTrue();
    }

    @Test
    void cachesChatCompletionsFallbackAfterFirst404AndSendsReasoningEffort() throws Exception {
        java.util.concurrent.atomic.AtomicInteger responsesHits = new java.util.concurrent.atomic.AtomicInteger(0);
        java.util.concurrent.atomic.AtomicInteger chatHits = new java.util.concurrent.atomic.AtomicInteger(0);
        AtomicReference<String> lastChatBody = new AtomicReference<>();

        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/v1/responses", exchange -> {
            responsesHits.incrementAndGet();
            exchange.sendResponseHeaders(404, -1);
            exchange.close();
        });
        server.createContext("/v1/chat/completions", exchange -> {
            chatHits.incrementAndGet();
            lastChatBody.set(new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
            byte[] respBytes = """
                    {
                      "object": "chat.completion",
                      "choices": [
                        {
                          "message": {
                            "role": "assistant",
                            "content": "Fast OK"
                          }
                        }
                      ]
                    }
                    """.getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().set("Content-Type", "application/json");
            exchange.sendResponseHeaders(200, respBytes.length);
            exchange.getResponseBody().write(respBytes);
            exchange.close();
        });
        server.start();
        String baseUrl = "http://127.0.0.1:" + server.getAddress().getPort() + "/v1";

        AppProperties props = new AppProperties(
                new AppProperties.Cors(List.of("http://localhost:5173")),
                new AppProperties.Jwt("dGVzdC1zZWNyZXQta2V5LWZvci1zdHVkeWxlbnMtand0LXNlcnZpY2UtdGVzdHMtMjU2Yml0cw==", 900_000L, 604_800_000L),
                new AppProperties.Cookie("studylens_refresh_token", false, "Lax", ""),
                new AppProperties.Google(""),
                new AppProperties.PasswordReset(15L),
                new AppProperties.OpenAi("test-key", baseUrl, "cheaperinference/beam-contributor", 30, "none"),
                new AppProperties.Upload(15_728_640L, 60_000));

        RestOpenAiClient client = new RestOpenAiClient(props);
        assertThat(client.generateText("Sys", List.of(Map.of("role", "user", "content", "1")))).isEqualTo("Fast OK");
        assertThat(client.generateText("Sys", List.of(Map.of("role", "user", "content", "2")))).isEqualTo("Fast OK");

        assertThat(responsesHits.get()).isEqualTo(1);
        assertThat(chatHits.get()).isEqualTo(2);
        assertThat(MAPPER.readTree(lastChatBody.get()).path("reasoning_effort").asText()).isEqualTo("none");
    }

  private String startMockServer(AtomicReference<String> capturedBody, String responseBody) throws IOException {
    server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
    server.createContext("/v1/responses", exchange -> {
      byte[] reqBytes = exchange.getRequestBody().readAllBytes();
      capturedBody.set(new String(reqBytes, StandardCharsets.UTF_8));
      byte[] respBytes = responseBody.getBytes(StandardCharsets.UTF_8);
      exchange.getResponseHeaders().set("Content-Type", "application/json");
      exchange.sendResponseHeaders(200, respBytes.length);
      exchange.getResponseBody().write(respBytes);
      exchange.close();
    });
    server.start();
    return "http://127.0.0.1:" + server.getAddress().getPort() + "/v1";
  }

  private static AppProperties buildProps(String baseUrl) {
    return new AppProperties(
        new AppProperties.Cors(List.of("http://localhost:5173")),
        new AppProperties.Jwt("dGVzdC1zZWNyZXQta2V5LWZvci1zdHVkeWxlbnMtand0LXNlcnZpY2UtdGVzdHMtMjU2Yml0cw==", 900_000L,
            604_800_000L),
        new AppProperties.Cookie("studylens_refresh_token", false, "Lax", ""),
        new AppProperties.Google(""),
        new AppProperties.PasswordReset(15L),
        new AppProperties.OpenAi("test-key", baseUrl, "ag/gemini-3.1-flash-lite", 30),
        new AppProperties.Upload(15_728_640L, 60_000));
  }
}
