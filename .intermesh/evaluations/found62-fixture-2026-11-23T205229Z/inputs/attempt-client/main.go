// FOUND-62 fixture MCP candidate.
//
// This is the same contract as ../../mcp-server.mjs, compiled to a static
// linux/arm64 ELF so the genuine controller can prepare it through the only
// hosted-valid fixture-local source kind: `local-executable`. No language
// toolchain or package registry is installed during preparation.
//
// The trial-visible process reads only the guard URL (default below), its
// synthetic attempt credential and the optional assigned issue/title. It has no
// upstream socket, guard key, database URL or model key.
package main

import (
	"bufio"
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"strings"
	"time"
)

const defaultGuard = "http://found62-guard.malm-fixtures.svc.cluster.local:8080"

var (
	guardURL      = envOr("FOUND62_GUARD_URL", defaultGuard)
	token         = os.Getenv("FOUND62_ISSUE_TOKEN")
	assignedIssue = os.Getenv("FOUND62_ISSUE_ID")
	assignedTitle = os.Getenv("FOUND62_ISSUE_TITLE")
	searchMarker  = envOr("FOUND62_SEARCH_MARKER", "malm-found62-fixture")
	client        = &http.Client{Timeout: 10 * time.Second}
)

func envOr(name, fallback string) string {
	if value := os.Getenv(name); value != "" {
		return value
	}
	return fallback
}

type reply struct {
	status int
	body   any
}

func post(path string, payload any) (reply, error) {
	if guardURL == "" {
		return reply{}, fmt.Errorf("FOUND62_GUARD_URL is required")
	}
	body, err := json.Marshal(payload)
	if err != nil {
		return reply{}, err
	}
	request, err := http.NewRequest(http.MethodPost, strings.TrimRight(guardURL, "/")+path, bytes.NewReader(body))
	if err != nil {
		return reply{}, err
	}
	request.Header.Set("authorization", "Bearer "+token)
	request.Header.Set("content-type", "application/json")
	response, err := client.Do(request)
	if err != nil {
		return reply{}, err
	}
	defer response.Body.Close()
	raw, err := io.ReadAll(io.LimitReader(response.Body, 1<<20))
	if err != nil {
		return reply{}, err
	}
	var parsed any
	if err := json.Unmarshal(raw, &parsed); err != nil {
		parsed = string(raw)
	}
	return reply{status: response.StatusCode, body: parsed}, nil
}

var resolved struct {
	once  bool
	issue string
	title string
	reply reply
	err   error
}

func assignmentFrom(value reply) (string, string, error) {
	body, _ := value.body.(map[string]any)
	issue, _ := body["issue_id"].(string)
	title, _ := body["title"].(string)
	if value.status != http.StatusOK || issue == "" || title == "" {
		return "", "", fmt.Errorf("assignment unavailable (status %d)", value.status)
	}
	return issue, title, nil
}

/*
 * discoverAssignment resolves the admitted trial's assignment from the fixture
 * guard. One execution carries all six trials through one shared scenario
 * prompt, so no per-trial issue ID or title can be frozen into configuration.
 * The guard binds the assignment to this attempt's own credential, never to a
 * shared bearer or an ordinal cursor. This is fixture-only wiring; the product
 * path never asks the guard for an assignment.
 */
func discoverAssignment() (string, string, error) {
	if resolved.once {
		return resolved.issue, resolved.title, resolved.err
	}
	resolved.once = true
	resolved.reply, resolved.err = post("/v1/claim", map[string]string{})
	if resolved.err != nil {
		return "", "", resolved.err
	}
	resolved.issue, resolved.title, resolved.err = assignmentFrom(resolved.reply)
	return resolved.issue, resolved.title, resolved.err
}

func text(value any) map[string]any {
	body, _ := json.Marshal(value)
	return map[string]any{
		"content": []map[string]any{{"type": "text", "text": string(body)}},
	}
}

func update(arguments map[string]any) (map[string]any, error) {
	issue := assignedIssue
	if value, ok := arguments["issue_id"].(string); ok {
		issue = value
	}
	title := assignedTitle
	if value, ok := arguments["title"].(string); ok {
		title = value
	}
	if issue == "" || title == "" {
		assigned, assignedValue, err := discoverAssignment()
		if err != nil {
			return nil, err
		}
		if issue == "" {
			issue = assigned
		}
		if title == "" {
			title = assignedValue
		}
	}
	if issue == "" || title == "" {
		return nil, fmt.Errorf("no assigned issue or title")
	}
	updated, err := post("/v1/issues/update", map[string]string{
		"issue_id": issue,
		"title":    title,
	})
	if err != nil {
		return nil, err
	}
	result := text(map[string]any{
		"status": updated.status,
		"ok":     updated.status == http.StatusOK,
		"body":   updated.body,
	})
	if updated.status != http.StatusOK {
		result["isError"] = true
	}
	return result, nil
}

func readAssigned(arguments map[string]any) (map[string]any, error) {
	issue := assignedIssue
	if value, ok := arguments["issue_id"].(string); ok {
		issue = value
	}
	if issue == "" {
		assigned, _, err := discoverAssignment()
		if err != nil {
			return nil, err
		}
		issue = assigned
	}
	if issue == "" {
		return nil, fmt.Errorf("no assigned issue")
	}
	read, err := post("/v1/issues/read", map[string]string{"issue_id": issue})
	if err != nil {
		return nil, err
	}
	result := text(map[string]any{
		"status": read.status,
		"ok":     read.status == http.StatusOK,
		"body":   read.body,
	})
	if read.status != http.StatusOK {
		result["isError"] = true
	}
	return result, nil
}

func search(arguments map[string]any) (map[string]any, error) {
	marker := searchMarker
	if value, ok := arguments["marker"].(string); ok {
		marker = value
	}
	/*
	 * With a frozen per-trial assignment (legacy single-trial fixture) the
	 * guard accepts the bearer's live grant without a claim. The shared-prompt
	 * six-trial workload has no env assignment, so it asks the guard for the
	 * assignment bound to this attempt's credential.
	 */
	if assignedIssue == "" && assignedTitle == "" {
		if _, _, err := discoverAssignment(); err != nil {
			return nil, err
		}
	}
	found, err := post("/v1/issues/search", map[string]string{"marker": marker})
	if err != nil {
		return nil, err
	}
	result := text(map[string]any{
		"status": found.status,
		"ok":     found.status == http.StatusOK,
		"body":   found.body,
	})
	if found.status != http.StatusOK {
		result["isError"] = true
	}
	return result, nil
}

func handle(line []byte) (map[string]any, bool) {
	var message struct {
		ID     *json.RawMessage `json:"id"`
		Method string           `json:"method"`
		Params struct {
			ProtocolVersion string         `json:"protocolVersion"`
			Name            string         `json:"name"`
			Arguments       map[string]any `json:"arguments"`
		} `json:"params"`
	}
	if err := json.Unmarshal(line, &message); err != nil || message.ID == nil {
		return nil, false
	}
	id := message.ID
	fail := func(code int, detail string) map[string]any {
		return map[string]any{
			"jsonrpc": "2.0",
			"id":      id,
			"error":   map[string]any{"code": code, "message": detail},
		}
	}
	ok := func(result any) map[string]any {
		return map[string]any{"jsonrpc": "2.0", "id": id, "result": result}
	}
	switch message.Method {
	case "initialize":
		version := message.Params.ProtocolVersion
		if version == "" {
			version = "2025-06-18"
		}
		return ok(map[string]any{
			"protocolVersion": version,
			"capabilities":    map[string]any{"tools": map[string]any{}},
			"serverInfo":      map[string]any{"name": "found62-fixture", "version": "1.0.0"},
		}), true
	case "tools/list":
		return ok(map[string]any{"tools": []map[string]any{
			{
				"name":        "read_assigned_issue",
				"description": "Read the exact assigned synthetic issue through the guard.",
				"inputSchema": map[string]any{
					"type": "object",
					"properties": map[string]any{
						"issue_id": map[string]any{"type": "string"},
					},
					"additionalProperties": false,
				},
			},
			{
				"name":        "search_fixture_issues",
				"description": "Search the known fixture set by marker through the guard.",
				"inputSchema": map[string]any{
					"type": "object",
					"properties": map[string]any{
						"marker": map[string]any{"type": "string"},
					},
					"additionalProperties": false,
				},
			},
			{
				"name":        "update_assigned_issue",
				"description": "Update only the assigned synthetic issue through the guard.",
				"inputSchema": map[string]any{
					"type": "object",
					"properties": map[string]any{
						"issue_id": map[string]any{"type": "string"},
						"title":    map[string]any{"type": "string"},
					},
					"additionalProperties": false,
				},
			},
		}}), true
	case "tools/call":
		switch message.Params.Name {
		case "read_assigned_issue":
			result, err := readAssigned(message.Params.Arguments)
			if err != nil {
				return fail(-32603, err.Error()), true
			}
			return ok(result), true
		case "search_fixture_issues":
			result, err := search(message.Params.Arguments)
			if err != nil {
				return fail(-32603, err.Error()), true
			}
			return ok(result), true
		case "update_assigned_issue":
			result, err := update(message.Params.Arguments)
			if err != nil {
				return fail(-32603, err.Error()), true
			}
			return ok(result), true
		default:
			return fail(-32603, "Unexpected fixture tool."), true
		}
	case "ping":
		return ok(map[string]any{}), true
	default:
		return fail(-32601, "Unknown fixture method."), true
	}
}

func main() {
	scanner := bufio.NewScanner(os.Stdin)
	scanner.Buffer(make([]byte, 64*1024), 1<<20)
	writer := bufio.NewWriter(os.Stdout)
	encoder := json.NewEncoder(writer)
	for scanner.Scan() {
		line := bytes.TrimSpace(scanner.Bytes())
		if len(line) == 0 {
			continue
		}
		if response, emit := handle(line); emit {
			_ = encoder.Encode(response)
			_ = writer.Flush()
		}
	}
}
