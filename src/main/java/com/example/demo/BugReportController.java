package com.example.demo;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.apache.commons.codec.binary.Base64;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.ss.usermodel.Workbook;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestMethod;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseBody;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

@Controller
@RequestMapping("/api/bugreport")
public class BugReportController {

    @Autowired
    private AppDataStorage appDataStorage;

    // 🌟 다중 사용자 동시 접근을 막아주는 철벽 락(Lock)
    private static final Object fileLock = new Object();

    // JSON 파싱용 매퍼
    private ObjectMapper objectMapper = new ObjectMapper();

    private String getBasePath() throws IOException {
        return appDataStorage.getModuleDir("bugReport").getAbsolutePath();
    }

    // JSON 파일 경로 리턴
    private File getJsonFile() throws IOException {
        return new File(appDataStorage.getModuleDir("bugReport"), "bugList.json");
    }

    // [내부함수] JSON 파일에서 데이터 읽기
    private List<Map<String, String>> loadBugDataFromFile() {
        File file;
        try {
            file = getJsonFile();
        } catch (IOException e) {
            return new ArrayList<>();
        }
        if (!file.exists())
            return new ArrayList<>();
        try {
            return objectMapper.readValue(file, new TypeReference<List<Map<String, String>>>() {
            });
        } catch (Exception e) {
            //e.printStackTrace();
            return new ArrayList<>();
        }
    }

    // [내부함수] JSON 파일에 데이터 덮어쓰기
    private void saveBugDataToFile(List<Map<String, String>> dataList) throws Exception {
        objectMapper.writerWithDefaultPrettyPrinter().writeValue(getJsonFile(), dataList);
    }

    /**
     * 1. 🟢 [테스터] 버그 저장
     */
    @RequestMapping(value = "/save.json", method = RequestMethod.POST)
    @ResponseBody
    public Map<String, Object> saveBugReport(@RequestBody BugReportVO vo) {
        Map<String, Object> result = new HashMap<>();
        String bugId = "BUG_" + new SimpleDateFormat("yyyyMMdd_HHmmssSSS").format(new Date());

        try {
            String imagePath = saveImageFile(bugId, vo.getImageData());

            Map<String, String> rowData = new HashMap<>();
            rowData.put("bugId", bugId);
            rowData.put("reporter", vo.getReporterName());
            rowData.put("comment", vo.getComment() != null ? vo.getComment() : "");
            rowData.put("date", new SimpleDateFormat("yyyy-MM-dd HH:mm:ss").format(new Date()));
            rowData.put("imagePath", imagePath);
            rowData.put("status", "N");
            rowData.put("assignee", "미정");
            rowData.put("devComment", ""); // 🌟 개발자 코멘트 초기값 추가

            synchronized (fileLock) {
                List<Map<String, String>> bugList = loadBugDataFromFile();
                bugList.add(rowData);
                saveBugDataToFile(bugList);
            }

            result.put("status", "success");
            result.put("bugId", bugId);
        } catch (Exception e) {
            //e.printStackTrace();
            result.put("status", "error");
            result.put("message", e.getMessage());
        }
        return result;
    }

    /**
     * 2. 🟡 [공통] 엑셀 다운로드 (개발자 코멘트 열 추가됨)
     */
    @RequestMapping(value = "/download.json", method = RequestMethod.GET)
    public void downloadExcel(HttpServletResponse response) {
        response.setContentType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
        response.setHeader("Content-Disposition", "attachment; filename=\"hanaSfa_BugReport_List.xlsx\"");

        try (Workbook wb = new XSSFWorkbook()) {
            Sheet sheet = wb.createSheet("버그리포트");

            Row headerRow = sheet.createRow(0);
            headerRow.createCell(0).setCellValue("버그ID");
            headerRow.createCell(1).setCellValue("테스터명");
            headerRow.createCell(2).setCellValue("코멘트");
            headerRow.createCell(3).setCellValue("접수일시");
            headerRow.createCell(4).setCellValue("이미지경로");
            headerRow.createCell(5).setCellValue("담당개발자");
            headerRow.createCell(6).setCellValue("조치여부");
            headerRow.createCell(7).setCellValue("개발자 코멘트"); // 🌟 헤더 추가

            List<Map<String, String>> bugList = loadBugDataFromFile();

            int rowIndex = 1;
            for (Map<String, String> data : bugList) {
                Row row = sheet.createRow(rowIndex++);
                row.createCell(0).setCellValue(data.get("bugId"));
                row.createCell(1).setCellValue(data.get("reporter"));
                row.createCell(2).setCellValue(data.get("comment"));
                row.createCell(3).setCellValue(data.get("date"));
                row.createCell(4).setCellValue(data.get("imagePath"));
                row.createCell(5).setCellValue(data.get("assignee"));
                row.createCell(6).setCellValue(data.get("status"));
                row.createCell(7).setCellValue(data.get("devComment") != null ? data.get("devComment") : ""); // 🌟 데이터
                                                                                                              // 추가
            }

            wb.write(response.getOutputStream());
            response.getOutputStream().flush();

        } catch (Exception e) {
            //e.printStackTrace();
        }
    }

    /**
     * 3. 👑 [공통] 현황판 버그 리스트 조회
     */
    @RequestMapping(value = "/list.json", method = RequestMethod.GET)
    @ResponseBody
    public List<Map<String, String>> getBugList() {
        return loadBugDataFromFile();
    }

    /**
     * 4. 👑 [관리자] 담당 개발자 배정
     */
    @RequestMapping(value = "/assign.json", method = RequestMethod.POST)
    @ResponseBody
    public Map<String, Object> assignDeveloper(@RequestBody Map<String, String> param) {
        Map<String, Object> result = new HashMap<>();
        String bugId = param.get("bugId");
        String assignee = param.get("assignee");

        try {
            synchronized (fileLock) {
                List<Map<String, String>> bugList = loadBugDataFromFile();
                boolean isFound = false;
                for (Map<String, String> row : bugList) {
                    if (row.get("bugId").equals(bugId)) {
                        row.put("assignee", assignee);
                        isFound = true;
                        break;
                    }
                }
                if (isFound) {
                    saveBugDataToFile(bugList);
                    result.put("status", "success");
                } else {
                    result.put("status", "error");
                    result.put("message", "버그ID를 찾을 수 없습니다.");
                }
            }
        } catch (Exception e) {
            result.put("status", "error");
            result.put("message", e.getMessage());
        }
        return result;
    }

    /**
     * 5. 💻 🌟 [신규] [개발자] 결함 상태 및 코멘트 업데이트
     */
    @RequestMapping(value = "/update.json", method = RequestMethod.POST)
    @ResponseBody
    public Map<String, Object> updateBugStatus(@RequestBody Map<String, String> param) {
        Map<String, Object> result = new HashMap<>();
        String bugId = param.get("bugId");
        String status = param.get("status");
        String devComment = param.get("devComment");

        try {
            synchronized (fileLock) {
                List<Map<String, String>> bugList = loadBugDataFromFile();
                boolean isFound = false;

                for (Map<String, String> row : bugList) {
                    if (row.get("bugId").equals(bugId)) {
                        row.put("status", status); // Y 또는 N
                        row.put("devComment", devComment != null ? devComment : "");
                        isFound = true;
                        break;
                    }
                }

                if (isFound) {
                    saveBugDataToFile(bugList);
                    result.put("status", "success");
                } else {
                    result.put("status", "error");
                    result.put("message", "해당 버그를 찾을 수 없습니다.");
                }
            }
        } catch (Exception e) {
            result.put("status", "error");
            result.put("message", e.getMessage());
        }
        return result;
    }


    @RequestMapping(value = "/updateForTester.json", method = RequestMethod.POST)
    @ResponseBody
    public Map<String, Object> updateBugStatusTester(@RequestBody Map<String, String> param) {
        Map<String, Object> result = new HashMap<>();
        String bugId = param.get("bugId");
        String status = param.get("status");
        // String devComment = param.get("devComment");

        try {
            synchronized (fileLock) {
                List<Map<String, String>> bugList = loadBugDataFromFile();
                boolean isFound = false;

                for (Map<String, String> row : bugList) {
                    if (row.get("bugId").equals(bugId)) {
                        row.put("status", status); 
                        // row.put("devComment", devComment != null ? devComment : "");
                        isFound = true;
                        break;
                    }
                }

                if (isFound) {
                    saveBugDataToFile(bugList);
                    result.put("status", "success");
                } else {
                    result.put("status", "error");
                    result.put("message", "해당 버그를 찾을 수 없습니다.");
                }
            }
        } catch (Exception e) {
            result.put("status", "error");
            result.put("message", e.getMessage());
        }
        return result;
    }

    // [내부함수] Base64 이미지 저장 로직
    private String saveImageFile(String bugId, String base64Data) throws IOException {
        String[] dataParts = base64Data.split(",");
        byte[] imageBytes = Base64.decodeBase64(dataParts[1]);
        String fileFolder = getBasePath() + File.separator + "images" + File.separator + bugId;
        File folder = new File(fileFolder);
        if (!folder.exists())
            folder.mkdirs();

        File imageFile = new File(fileFolder + File.separator + "screen.png");
        try (FileOutputStream fos = new FileOutputStream(imageFile)) {
            fos.write(imageBytes);
        }
        return "/resources/bugReport/images/" + bugId + "/screen.png";
        
    }

    @GetMapping("/image.json")
    @ResponseBody
    public void getBugImage(@RequestParam("bugId") String bugId, HttpServletResponse response, HttpServletRequest request) {
        
        try {
            String basePath = getBasePath()+"/images/";
            
            Path filePath = Paths.get(basePath , bugId , "screen.png");

            byte[] imageBytes = Files.readAllBytes(filePath);

            response.setContentType("image/png");
            response.setContentLength(imageBytes.length);
            OutputStream os = response.getOutputStream();
            os.write(imageBytes);
            os.flush();
            os.close();
            // return ResponseEntity.ok().contentType(MediaType.IMAGE_PNG).body(imageBytes);
        } catch (Exception e) {
            // return ResponseEntity.notFound().build();
            //log.debug("eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee"+e.toString());
            response.setStatus(HttpServletResponse.SC_NOT_FOUND);
        }
    }
}