package main

import (
	"bytes"
	"crypto/rand"
	"encoding/json"
	"errors"
	"image"
	_ "image/gif"
	_ "image/jpeg"
	_ "image/png"
	"io"
	"net/http"
	"slices"
	"sync"
	"time"

	_ "golang.org/x/image/webp"
)

const (
	maxImageBytes = 8 << 20
	maxStoreBytes = 64 << 20
	maxImages     = 40
	maxSessions   = 256
	sessionTTL    = time.Hour
)

type demoImage struct {
	contentType string
	data        []byte
	session     *demoSession
}

// The page keeps the ID in memory. An HttpOnly cookie lets the browser load
// images with a normal <img> without making the Markdown URL a public link.
type demoSession struct {
	id, secret string
	timer      *time.Timer
}

func (s *demoSession) owns(r *http.Request) bool {
	cookie, err := r.Cookie("tint-" + s.id)
	return err == nil && cookie.Value == s.secret
}

func (s *demoSession) cookie(maxAge int) *http.Cookie {
	return &http.Cookie{
		Name: "tint-" + s.id, Value: s.secret, Path: basePath + "/", MaxAge: maxAge,
		HttpOnly: true, SameSite: http.SameSiteStrictMode,
	}
}

type imageStore struct {
	mu       sync.Mutex
	sessions map[string]*demoSession
	images   map[string]demoImage
	size     int
}

func newImageStore() *imageStore {
	return &imageStore{
		sessions: make(map[string]*demoSession),
		images:   make(map[string]demoImage),
	}
}

func (s *imageStore) start(w http.ResponseWriter, _ *http.Request) {
	s.mu.Lock()
	if len(s.sessions) >= maxSessions {
		s.mu.Unlock()
		http.Error(w, "Too many demo sessions", http.StatusServiceUnavailable)
		return
	}
	page := &demoSession{id: rand.Text(), secret: rand.Text()}
	s.sessions[page.id] = page
	// pagehide is best effort, especially when a mobile browser is killed.
	page.timer = time.AfterFunc(sessionTTL, func() {
		s.mu.Lock()
		defer s.mu.Unlock()
		s.remove(page)
	})
	s.mu.Unlock()
	http.SetCookie(w, page.cookie(0))
	w.Header().Set("Cache-Control", "no-store")
	io.WriteString(w, page.id)
}

// Called with the store locked, including when a timeout races pagehide.
func (s *imageStore) remove(page *demoSession) {
	delete(s.sessions, page.id)
	for id, img := range s.images {
		if img.session == page {
			s.size -= len(img.data)
			delete(s.images, id)
		}
	}
}

func (s *imageStore) end(w http.ResponseWriter, r *http.Request) {
	s.mu.Lock()
	page := s.sessions[r.PathValue("session")]
	if page != nil && page.owns(r) {
		page.timer.Stop()
		s.remove(page)
		http.SetCookie(w, page.cookie(-1))
	}
	s.mu.Unlock()
	w.WriteHeader(http.StatusNoContent)
}

func (s *imageStore) put(id string, img demoImage) bool {
	s.mu.Lock()
	defer s.mu.Unlock()
	// A page can close while the request body is still being read.
	if s.sessions[img.session.id] != img.session {
		return false
	}
	if len(s.images) >= maxImages || s.size+len(img.data) > maxStoreBytes {
		return false
	}
	s.images[id] = img
	s.size += len(img.data)
	return true
}

func (s *imageStore) upload(w http.ResponseWriter, r *http.Request) {
	s.mu.Lock()
	page := s.sessions[r.Header.Get("X-Tint-Session")]
	s.mu.Unlock()
	if page == nil || !page.owns(r) {
		http.Error(w, "Demo session expired", http.StatusGone)
		return
	}
	data, err := io.ReadAll(http.MaxBytesReader(w, r.Body, maxImageBytes))
	if err != nil {
		var tooLarge *http.MaxBytesError
		if errors.As(err, &tooLarge) {
			http.Error(w, "Image exceeds 8 MB", http.StatusRequestEntityTooLarge)
		} else {
			http.Error(w, "Could not read image", http.StatusBadRequest)
		}
		return
	}
	// Identify the image from its bytes, not the browser's filename or MIME type.
	_, format, err := image.DecodeConfig(bytes.NewReader(data))
	if err != nil || !slices.Contains([]string{"png", "jpeg", "gif", "webp"}, format) {
		http.Error(w, "Choose a PNG, JPEG, GIF or WebP image", http.StatusUnsupportedMediaType)
		return
	}
	id := rand.Text()
	if !s.put(id, demoImage{contentType: "image/" + format, data: data, session: page}) {
		http.Error(w, "Could not store image", http.StatusServiceUnavailable)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]string{"url": basePath + "/uploads/" + id})
}

func (s *imageStore) serve(w http.ResponseWriter, r *http.Request) {
	s.mu.Lock()
	img, ok := s.images[r.PathValue("id")]
	s.mu.Unlock()
	w.Header().Set("Cache-Control", "no-store")
	if !ok || !img.session.owns(r) {
		http.NotFound(w, r)
		return
	}
	w.Header().Set("Content-Type", img.contentType)
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.Header().Set("Cross-Origin-Resource-Policy", "same-origin")
	w.Write(img.data)
}
