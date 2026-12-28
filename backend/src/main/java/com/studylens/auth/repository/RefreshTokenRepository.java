package com.studylens.auth.repository;

import com.studylens.auth.model.RefreshToken;
import java.util.List;
import java.util.Optional;
import org.springframework.data.mongodb.repository.MongoRepository;

public interface RefreshTokenRepository extends MongoRepository<RefreshToken, String> {

    Optional<RefreshToken> findByTokenHashAndDeletedAtIsNull(String tokenHash);

    List<RefreshToken> findAllByUserIdAndRevokedFalseAndDeletedAtIsNull(String userId);
}
