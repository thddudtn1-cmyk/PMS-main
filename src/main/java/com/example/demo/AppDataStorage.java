package com.example.demo;

import java.io.File;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.util.stream.Stream;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import jakarta.annotation.PostConstruct;
import jakarta.servlet.ServletContext;

/**
 * 앱 데이터를 톰캣 임시 경로(getRealPath)가 아닌 영구 디렉터리에 저장한다.
 * Spring Boot 내장 톰캣 재시작 시 temp/webapps 경로는 삭제되므로 ./data 를 사용한다.
 */
@Component
public class AppDataStorage {

    private final ServletContext servletContext;
    private final Path basePath;

    public AppDataStorage(
            ServletContext servletContext,
            @Value("${app.storage.path:./data}") String storagePath) throws IOException {
        this.servletContext = servletContext;
        this.basePath = Paths.get(storagePath).toAbsolutePath().normalize();
        Files.createDirectories(this.basePath);
    }

    @PostConstruct
    public void migrateLegacyDataIfNeeded() throws IOException {
        migrateModule("wbs", "wbsTaskList.json");
        migrateModule("bugReport", "bugList.json");
    }

    public Path getModulePath(String module) throws IOException {
        Path path = basePath.resolve(module);
        Files.createDirectories(path);
        return path;
    }

    public File getModuleDir(String module) throws IOException {
        return getModulePath(module).toFile();
    }

    private void migrateModule(String module, String jsonFileName) throws IOException {
        Path targetDir = getModulePath(module);
        Path targetJson = targetDir.resolve(jsonFileName);
        if (Files.exists(targetJson)) {
            return;
        }

        String legacyBase = servletContext.getRealPath("/resources/" + module);
        if (legacyBase == null) {
            return;
        }

        Path legacyDir = Paths.get(legacyBase);
        Path legacyJson = legacyDir.resolve(jsonFileName);
        if (!Files.exists(legacyJson)) {
            return;
        }

        Files.copy(legacyJson, targetJson, StandardCopyOption.REPLACE_EXISTING);

        Path legacyImages = legacyDir.resolve("images");
        if (!Files.isDirectory(legacyImages)) {
            return;
        }

        Path targetImages = targetDir.resolve("images");
        Files.createDirectories(targetImages);
        try (Stream<Path> files = Files.walk(legacyImages)) {
            files.forEach(source -> {
                try {
                    Path dest = targetImages.resolve(legacyImages.relativize(source));
                    if (Files.isDirectory(source)) {
                        Files.createDirectories(dest);
                    } else {
                        Files.createDirectories(dest.getParent());
                        Files.copy(source, dest, StandardCopyOption.REPLACE_EXISTING);
                    }
                } catch (IOException ignored) {
                    // legacy migration best-effort
                }
            });
        }
    }
}
