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
)

type demoImage struct {
	id, contentType string
	data            []byte
	expires         time.Time
}

// Keep only recent demo images, oldest first. Expire links even on a quiet site.
type imageStore struct {
	mu     sync.Mutex
	images []demoImage
	size   int
}

func (s *imageStore) put(img demoImage) {
	s.mu.Lock()
	defer s.mu.Unlock()
	img.expires = time.Now().Add(time.Hour)
	for len(s.images) >= maxImages || s.size+len(img.data) > maxStoreBytes {
		s.size -= len(s.images[0].data)
		s.images = slices.Delete(s.images, 0, 1)
	}
	s.images = append(s.images, img)
	s.size += len(img.data)
}

func (s *imageStore) get(id string) (demoImage, bool) {
	s.mu.Lock()
	defer s.mu.Unlock()
	for _, img := range s.images {
		if img.id == id && time.Now().Before(img.expires) {
			return img, true
		}
	}
	return demoImage{}, false
}

func (s *imageStore) upload(w http.ResponseWriter, r *http.Request) {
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
	s.put(demoImage{id: id, contentType: "image/" + format, data: data})
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]string{"url": "/uploads/" + id})
}

func (s *imageStore) serve(w http.ResponseWriter, r *http.Request) {
	img, ok := s.get(r.PathValue("id"))
	if !ok {
		http.NotFound(w, r)
		return
	}
	w.Header().Set("Content-Type", img.contentType)
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("Cross-Origin-Resource-Policy", "same-origin")
	w.Write(img.data)
}
