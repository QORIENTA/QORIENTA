// Run go run example.go from the repository root. No external packages.
package main

import (
	"encoding/json"
	"fmt"
	"log"
	"os"
)

type counts struct {
	PublicKey, SPKI, Ciphertext, RawRecord, SPKIRecord int
}

// encoding/json uses padded Base64 for byte slices. The zero buffers
// represent lengths only and contain no cryptographic material.
func measure(keySize, ciphertextSize, version int) int {
	record := struct {
		PublicKey  []byte `json:"publicKey"`
		Ciphertext []byte `json:"ciphertext"`
		Version    int    `json:"version,omitempty"`
	}{make([]byte, keySize), make([]byte, ciphertextSize), version}
	encoded, err := json.Marshal(record)
	if err != nil {
		log.Fatal(err)
	}
	return len(encoded)
}

func main() {
	data, err := os.ReadFile("sizing-counts.json")
	if err != nil {
		log.Fatal(err)
	}
	var examples struct{ Variants map[string]counts }
	if err := json.Unmarshal(data, &examples); err != nil {
		log.Fatal(err)
	}
	for _, variant := range []string{"512", "768", "1024"} {
		row := examples.Variants[variant]
		for _, format := range []struct {
			name              string
			keySize, expected int
		}{{"raw", row.PublicKey, row.RawRecord}, {"spki", row.SPKI, row.SPKIRecord}} {
			base := measure(format.keySize, row.Ciphertext, 0)
			total := measure(format.keySize, row.Ciphertext, 1)
			if base != format.expected || total != base+12 {
				log.Fatal("Unexpected size for the example record")
			}
			fmt.Printf("ML-KEM-%s %s: %d -> %d bytes\n", variant, format.name, base, total)
		}
	}
}
