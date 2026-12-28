package com.studylens.auth.repository;

import com.studylens.auth.model.PasswordResetToken;
import java.util.List;
import java.util.Optional;
import org.springframework.data.mongodb.repository.MongoRepository;

public interface PasswordResetTokenRepository extends MongoRepository<PasswordResetToken, String> {

    Optional<PasswordResetToken> findByTokenHashAndDeletedAtIsNull(String tokenHash);

    List<PasswordResetToken> findAllByUserIdAndDeletedAtIsNull(String userId);
}
