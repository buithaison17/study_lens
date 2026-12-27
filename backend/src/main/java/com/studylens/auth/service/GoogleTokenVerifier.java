package com.studylens.auth.service;

public interface GoogleTokenVerifier {

    GoogleIdTokenInfo verify(String idToken);
}
