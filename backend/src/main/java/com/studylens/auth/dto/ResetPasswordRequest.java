package com.studylens.auth.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ResetPasswordRequest(
        @NotBlank(message = "Mã đặt lại mật khẩu không được để trống.")
        String token,

        @NotBlank(message = "Mật khẩu mới không được để trống.")
        @Size(min = 8, max = 128, message = "Mật khẩu mới cần tối thiểu 8 ký tự.")
        String newPassword) {}
