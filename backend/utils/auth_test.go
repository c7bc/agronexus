package utils

import "testing"

func TestAccessAndRefreshTokensHaveDistinctPurposes(t *testing.T) {
	t.Setenv("JWT_SECRET", "synthetic-key-only-for-isolated-tests")

	access, err := GenerateJWT("user-1", "local@example.test", "Gratuito")
	if err != nil {
		t.Fatal(err)
	}
	first, err := GenerateRefreshToken("user-1")
	if err != nil {
		t.Fatal(err)
	}
	second, err := GenerateRefreshToken("user-1")
	if err != nil {
		t.Fatal(err)
	}
	if first == second {
		t.Fatal("each refresh token must have a distinct identity")
	}
	if claims, err := ValidateJWT(access); err != nil || claims.UserID != "user-1" {
		t.Fatalf("access validation failed: %v", err)
	}
	if userID, err := ValidateRefreshToken(first); err != nil || userID != "user-1" {
		t.Fatalf("refresh validation failed: %v", err)
	}
	if _, err := ValidateJWT(first); err == nil {
		t.Fatal("a refresh token cannot authorize a protected route")
	}
	if _, err := ValidateRefreshToken(access); err == nil {
		t.Fatal("an access token cannot rotate a session")
	}
}
