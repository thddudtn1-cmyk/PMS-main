package com.example.demo;

import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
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

import javax.imageio.ImageIO;

import org.apache.commons.codec.binary.Base64;
import org.apache.poi.ss.usermodel.Cell;
import org.apache.poi.ss.usermodel.CellStyle;
import org.apache.poi.ss.usermodel.CellType;
import org.apache.poi.ss.usermodel.ClientAnchor;
import org.apache.poi.ss.usermodel.DateUtil;
import org.apache.poi.ss.usermodel.Picture;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.ss.usermodel.VerticalAlignment;
import org.apache.poi.ss.usermodel.Workbook;
import org.apache.poi.xssf.usermodel.XSSFClientAnchor;
import org.apache.poi.xssf.usermodel.XSSFDrawing;
import org.apache.poi.xssf.usermodel.XSSFSheet;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestMethod;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseBody;
import org.springframework.web.multipart.MultipartFile;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;

import jakarta.servlet.http.HttpServletResponse;

@Controller
@RequestMapping("/api/wbs")
public class WbsController {

    private static final float IMAGE_ROW_HEIGHT = 255f;
    private static final int IMAGE_COL_WIDTH = 21000;
    private static final int EXCEL_IMAGE_MAX_WIDTH = 1260;
    private static final int EXCEL_IMAGE_MAX_HEIGHT = 720;

    @Autowired
    private AppDataStorage appDataStorage;

    private static final Object fileLock = new Object();
    private final ObjectMapper objectMapper = new ObjectMapper();

    private String getBasePath() throws IOException {
        return appDataStorage.getModuleDir("wbs").getAbsolutePath();
    }

    private File getJsonFile() throws IOException {
        return new File(appDataStorage.getModuleDir("wbs"), "wbsTaskList.json");
    }

    private List<Map<String, String>> loadTaskDataFromFile() {
        File file;
        try {
            file = getJsonFile();
        } catch (IOException e) {
            return new ArrayList<>();
        }
        if (!file.exists()) {
            return new ArrayList<>();
        }
        try {
            return objectMapper.readValue(file, new TypeReference<List<Map<String, String>>>() {
            });
        } catch (Exception e) {
            return new ArrayList<>();
        }
    }

    private void saveTaskDataToFile(List<Map<String, String>> dataList) throws Exception {
        objectMapper.writerWithDefaultPrettyPrinter().writeValue(getJsonFile(), dataList);
    }

    /**
     * 1-1. WBS 엑셀 업로드 양식 다운로드
     * 컬럼: 순번, 작업명, 작업내용, 시작일자, 종료일자, 담당 개발자
     */
    @GetMapping("/template.json")
    public void downloadUploadTemplate(HttpServletResponse response) {
        response.setContentType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
        response.setHeader("Content-Disposition", "attachment; filename=\"hanaSfa_WBS_Upload_Template.xlsx\"");

        try (XSSFWorkbook wb = new XSSFWorkbook()) {
            XSSFSheet sheet = wb.createSheet("WBS업로드양식");

            String[] headers = { "순번", "작업명", "작업내용", "시작일자", "종료일자", "담당 개발자" };
            Row headerRow = sheet.createRow(0);
            for (int i = 0; i < headers.length; i++) {
                headerRow.createCell(i).setCellValue(headers[i]);
                sheet.setColumnWidth(i, i == 2 ? 12000 : 4500);
            }

            String[][] samples = {
                    { "1", "로그인 화면 개발", "사용자 로그인 UI 및 인증 연동", "2026-07-01", "2026-07-05", "홍길동" },
                    { "2", "메인 대시보드", "KPI 위젯 및 차트 구현", "2026-07-06", "2026-07-12", "김개발" }
            };
            for (int r = 0; r < samples.length; r++) {
                Row row = sheet.createRow(r + 1);
                for (int c = 0; c < samples[r].length; c++) {
                    row.createCell(c).setCellValue(samples[r][c]);
                }
            }

            wb.write(response.getOutputStream());
            response.getOutputStream().flush();
        } catch (Exception e) {
            // ignore
        }
    }

    /**
     * 1. 관리자 WBS 엑셀 업로드
     * 컬럼: 순번, 작업명, 작업내용, 시작일자, 종료일자, 담당 개발자
     */
    @PostMapping("/upload.json")
    @ResponseBody
    public Map<String, Object> uploadWbsExcel(@RequestParam("file") MultipartFile file) {
        Map<String, Object> result = new HashMap<>();

        if (file == null || file.isEmpty()) {
            result.put("status", "error");
            result.put("message", "업로드할 파일이 없습니다.");
            return result;
        }

        String filename = file.getOriginalFilename();
        if (filename == null || (!filename.endsWith(".xlsx") && !filename.endsWith(".xls"))) {
            result.put("status", "error");
            result.put("message", "엑셀 파일(.xlsx)만 업로드 가능합니다.");
            return result;
        }

        try (InputStream is = file.getInputStream(); Workbook wb = new XSSFWorkbook(is)) {
            Sheet sheet = wb.getSheetAt(0);
            List<Map<String, String>> taskList = new ArrayList<>();
            String uploadDate = new SimpleDateFormat("yyyy-MM-dd HH:mm:ss").format(new Date());

            for (int i = 1; i <= sheet.getLastRowNum(); i++) {
                Row row = sheet.getRow(i);
                if (row == null) {
                    continue;
                }

                String seqNo = getCellString(row.getCell(0));
                String taskName = getCellString(row.getCell(1));
                String taskContent = getCellString(row.getCell(2));
                String startDate = getCellString(row.getCell(3));
                String endDate = getCellString(row.getCell(4));
                String assignee = getCellString(row.getCell(5));

                if (taskName.isEmpty() && assignee.isEmpty()) {
                    continue;
                }

                Map<String, String> task = new HashMap<>();
                String taskId = "WBS_" + String.format("%04d", i);
                task.put("taskId", taskId);
                task.put("seqNo", seqNo.isEmpty() ? String.valueOf(i) : seqNo);
                task.put("taskName", taskName);
                task.put("taskContent", taskContent);
                task.put("startDate", startDate);
                task.put("endDate", endDate);
                task.put("assignee", assignee);
                task.put("status", "BEFORE");
                task.put("devMemo", "");
                task.put("testImagePath", "");
                task.put("workImagePath", "");
                task.put("uploadedAt", uploadDate);
                task.put("updatedAt", uploadDate);
                task.put("completedAt", "");
                taskList.add(task);
            }

            if (taskList.isEmpty()) {
                result.put("status", "error");
                result.put("message", "엑셀에서 유효한 작업 데이터를 찾을 수 없습니다.");
                return result;
            }

            synchronized (fileLock) {
                saveTaskDataToFile(taskList);
            }

            result.put("status", "success");
            result.put("count", taskList.size());
        } catch (Exception e) {
            result.put("status", "error");
            result.put("message", "엑셀 파싱 중 오류: " + e.getMessage());
        }
        return result;
    }

    /**
     * 2. 작업 목록 조회
     */
    @RequestMapping(value = "/list.json", method = RequestMethod.GET)
    @ResponseBody
    public List<Map<String, String>> getTaskList() {
        return loadTaskDataFromFile();
    }

    /**
     * 3. 개발자 작업 상태 업데이트 (개발 전 / 개발 중)
     */
    @PostMapping("/update.json")
    @ResponseBody
    public Map<String, Object> updateTaskStatus(@RequestBody Map<String, String> param) {
        Map<String, Object> result = new HashMap<>();
        String taskId = param.get("taskId");
        String status = param.get("status");

        if (taskId == null || status == null) {
            result.put("status", "error");
            result.put("message", "필수 파라미터가 누락되었습니다.");
            return result;
        }

        if (!status.equals("BEFORE") && !status.equals("IN_PROGRESS") && !status.equals("DONE")) {
            result.put("status", "error");
            result.put("message", "유효하지 않은 상태값입니다.");
            return result;
        }

        try {
            synchronized (fileLock) {
                List<Map<String, String>> taskList = loadTaskDataFromFile();
                boolean isFound = false;

                for (Map<String, String> row : taskList) {
                    if (row.get("taskId").equals(taskId)) {
                        row.put("status", status);
                        row.put("updatedAt", new SimpleDateFormat("yyyy-MM-dd HH:mm:ss").format(new Date()));
                        if (param.get("devMemo") != null) {
                            row.put("devMemo", param.get("devMemo"));
                        }
                        if (!status.equals("DONE")) {
                            row.put("completedAt", "");
                        }
                        isFound = true;
                        break;
                    }
                }

                if (isFound) {
                    saveTaskDataToFile(taskList);
                    result.put("status", "success");
                } else {
                    result.put("status", "error");
                    result.put("message", "작업을 찾을 수 없습니다.");
                }
            }
        } catch (Exception e) {
            result.put("status", "error");
            result.put("message", e.getMessage());
        }
        return result;
    }

    /**
     * 4. 개발 완료 + 단위테스트 캡처 업로드
     */
    @PostMapping("/complete.json")
    @ResponseBody
    public Map<String, Object> completeTaskWithCapture(@RequestBody Map<String, String> param) {
        Map<String, Object> result = new HashMap<>();
        String taskId = param.get("taskId");
        String imageData = param.get("imageData");
        String devMemo = param.get("devMemo");

        if (taskId == null || imageData == null || imageData.isEmpty()) {
            result.put("status", "error");
            result.put("message", "작업 ID와 테스트 캡처 이미지가 필요합니다.");
            return result;
        }

        try {
            String imagePath = saveTestImageFile(taskId, imageData);
            String now = new SimpleDateFormat("yyyy-MM-dd HH:mm:ss").format(new Date());

            synchronized (fileLock) {
                List<Map<String, String>> taskList = loadTaskDataFromFile();
                boolean isFound = false;

                for (Map<String, String> row : taskList) {
                    if (row.get("taskId").equals(taskId)) {
                        row.put("status", "DONE");
                        row.put("testImagePath", imagePath);
                        if (devMemo != null) {
                            row.put("devMemo", devMemo);
                        }
                        row.put("updatedAt", now);
                        row.put("completedAt", now);
                        isFound = true;
                        break;
                    }
                }

                if (isFound) {
                    saveTaskDataToFile(taskList);
                    result.put("status", "success");
                } else {
                    result.put("status", "error");
                    result.put("message", "작업을 찾을 수 없습니다.");
                }
            }
        } catch (Exception e) {
            result.put("status", "error");
            result.put("message", e.getMessage());
        }
        return result;
    }

    /**
     * 5. 개발자 메모 / 작업 캡처 저장
     */
    @PostMapping("/memo.json")
    @ResponseBody
    public Map<String, Object> saveDevMemo(@RequestBody Map<String, String> param) {
        Map<String, Object> result = new HashMap<>();
        String taskId = param.get("taskId");
        String devMemo = param.get("devMemo");
        String imageData = param.get("imageData");

        if (taskId == null) {
            result.put("status", "error");
            result.put("message", "작업 ID가 필요합니다.");
            return result;
        }

        if ((devMemo == null || devMemo.isEmpty()) && (imageData == null || imageData.isEmpty())) {
            result.put("status", "error");
            result.put("message", "메모 또는 캡처 이미지를 입력해 주세요.");
            return result;
        }

        try {
            String workImagePath = null;
            if (imageData != null && !imageData.isEmpty()) {
                workImagePath = saveWorkImageFile(taskId, imageData);
            }
            String now = new SimpleDateFormat("yyyy-MM-dd HH:mm:ss").format(new Date());

            synchronized (fileLock) {
                List<Map<String, String>> taskList = loadTaskDataFromFile();
                boolean isFound = false;

                for (Map<String, String> row : taskList) {
                    if (row.get("taskId").equals(taskId)) {
                        if (devMemo != null) {
                            row.put("devMemo", devMemo);
                        }
                        if (workImagePath != null) {
                            row.put("workImagePath", workImagePath);
                        }
                        row.put("updatedAt", now);
                        isFound = true;
                        break;
                    }
                }

                if (isFound) {
                    saveTaskDataToFile(taskList);
                    result.put("status", "success");
                } else {
                    result.put("status", "error");
                    result.put("message", "작업을 찾을 수 없습니다.");
                }
            }
        } catch (Exception e) {
            result.put("status", "error");
            result.put("message", e.getMessage());
        }
        return result;
    }

    /**
     * 6. 캡처 이미지 조회 (type=test: 단위테스트, type=work: 작업 캡처)
     */
    @GetMapping("/image.json")
    @ResponseBody
    public void getTaskImage(@RequestParam("taskId") String taskId,
            @RequestParam(value = "type", defaultValue = "test") String type,
            HttpServletResponse response) {
        try {
            String fileName = "work".equals(type) ? "work.png" : "test.png";
            Path filePath = Paths.get(getBasePath(), "images", taskId, fileName);
            byte[] imageBytes = Files.readAllBytes(filePath);

            response.setContentType("image/png");
            response.setContentLength(imageBytes.length);
            OutputStream os = response.getOutputStream();
            os.write(imageBytes);
            os.flush();
            os.close();
        } catch (Exception e) {
            response.setStatus(HttpServletResponse.SC_NOT_FOUND);
        }
    }

    /**
     * 7. WBS 현황 엑셀 다운로드
     */
    @GetMapping("/download.json")
    public void downloadExcel(HttpServletResponse response) {
        response.setContentType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
        response.setHeader("Content-Disposition", "attachment; filename=\"hanaSfa_WBS_List.xlsx\"");

        try (XSSFWorkbook wb = new XSSFWorkbook()) {
            XSSFSheet sheet = wb.createSheet("프로젝트WBS");

            CellStyle wrapStyle = wb.createCellStyle();
            wrapStyle.setWrapText(true);
            wrapStyle.setVerticalAlignment(VerticalAlignment.TOP);

            Row headerRow = sheet.createRow(0);
            String[] headers = {
                    "순번", "작업ID", "작업명", "작업내용", "시작일자", "종료일자",
                    "담당개발자", "작업상태", "개발자메모", "완료일시", "작업 캡처", "단위테스트 캡처"
            };
            for (int i = 0; i < headers.length; i++) {
                headerRow.createCell(i).setCellValue(headers[i]);
            }

            sheet.setColumnWidth(2, 8000);
            sheet.setColumnWidth(3, 12000);
            sheet.setColumnWidth(8, 10000);
            sheet.setColumnWidth(10, IMAGE_COL_WIDTH);
            sheet.setColumnWidth(11, IMAGE_COL_WIDTH);

            String basePath = getBasePath();
            List<Map<String, String>> taskList = loadTaskDataFromFile();
            int rowIndex = 1;
            for (Map<String, String> data : taskList) {
                Row row = sheet.createRow(rowIndex);
                String taskId = data.get("taskId");
                String taskName = normalizeLineBreaks(data.get("taskName"));
                String taskContent = normalizeLineBreaks(data.get("taskContent"));
                String devMemo = normalizeLineBreaks(data.get("devMemo"));

                setCellValue(row.createCell(0), data.get("seqNo"), wrapStyle);
                setCellValue(row.createCell(1), taskId, wrapStyle);
                setCellValue(row.createCell(2), taskName, wrapStyle);
                setCellValue(row.createCell(3), taskContent, wrapStyle);
                setCellValue(row.createCell(4), data.get("startDate"), wrapStyle);
                setCellValue(row.createCell(5), data.get("endDate"), wrapStyle);
                setCellValue(row.createCell(6), data.get("assignee"), wrapStyle);
                setCellValue(row.createCell(7), toStatusLabel(data.get("status")), wrapStyle);
                setCellValue(row.createCell(8), devMemo, wrapStyle);
                setCellValue(row.createCell(9), data.get("completedAt"), wrapStyle);

                boolean hasWorkImage = embedImageInCell(wb, sheet, rowIndex, 10,
                        Paths.get(basePath, "images", taskId, "work.png"));
                boolean hasTestImage = embedImageInCell(wb, sheet, rowIndex, 11,
                        Paths.get(basePath, "images", taskId, "test.png"));

                float rowHeight = sheet.getDefaultRowHeightInPoints();
                int lineCount = Math.max(Math.max(countLines(taskName), countLines(taskContent)), countLines(devMemo));
                if (lineCount > 1) {
                    rowHeight = Math.max(rowHeight, lineCount * sheet.getDefaultRowHeightInPoints());
                }
                if (hasWorkImage || hasTestImage) {
                    rowHeight = Math.max(rowHeight, IMAGE_ROW_HEIGHT);
                }
                row.setHeightInPoints(rowHeight);

                rowIndex++;
            }

            wb.write(response.getOutputStream());
            response.getOutputStream().flush();
        } catch (Exception e) {
            // ignore
        }
    }

    private boolean embedImageInCell(XSSFWorkbook workbook, XSSFSheet sheet, int rowIndex, int colIndex,
            Path imagePath) {
        if (!Files.isRegularFile(imagePath)) {
            return false;
        }
        try {
            byte[] imageBytes = scaleImageForExcel(imagePath);
            if (imageBytes == null || imageBytes.length == 0) {
                return false;
            }
            int pictureIndex = workbook.addPicture(imageBytes, Workbook.PICTURE_TYPE_PNG);
            XSSFDrawing drawing = sheet.createDrawingPatriarch();
            XSSFClientAnchor anchor = drawing.createAnchor(0, 0, 0, 0, colIndex, rowIndex, colIndex + 1, rowIndex + 1);
            anchor.setAnchorType(ClientAnchor.AnchorType.MOVE_AND_RESIZE);
            Picture picture = drawing.createPicture(anchor, pictureIndex);
            picture.resize(1.0);
            return true;
        } catch (IOException e) {
            return false;
        }
    }

    /**
     * 엑셀 삽입용 이미지 축소 (원본 비율 유지, 최대 가로/세로 제한)
     */
    private byte[] scaleImageForExcel(Path imagePath) throws IOException {
        BufferedImage original = ImageIO.read(imagePath.toFile());
        if (original == null) {
            return null;
        }

        int origWidth = original.getWidth();
        int origHeight = original.getHeight();
        if (origWidth <= 0 || origHeight <= 0) {
            return null;
        }

        double scale = Math.min(
                (double) EXCEL_IMAGE_MAX_WIDTH / origWidth,
                (double) EXCEL_IMAGE_MAX_HEIGHT / origHeight);
        if (scale >= 1.0) {
            return Files.readAllBytes(imagePath);
        }

        int newWidth = Math.max(1, (int) Math.round(origWidth * scale));
        int newHeight = Math.max(1, (int) Math.round(origHeight * scale));

        int imageType = original.getTransparency() == BufferedImage.OPAQUE
                ? BufferedImage.TYPE_INT_RGB
                : BufferedImage.TYPE_INT_ARGB;
        BufferedImage scaled = new BufferedImage(newWidth, newHeight, imageType);
        Graphics2D graphics = scaled.createGraphics();
        graphics.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BILINEAR);
        graphics.setRenderingHint(RenderingHints.KEY_RENDERING, RenderingHints.VALUE_RENDER_QUALITY);
        graphics.drawImage(original, 0, 0, newWidth, newHeight, null);
        graphics.dispose();

        ByteArrayOutputStream outputStream = new ByteArrayOutputStream();
        ImageIO.write(scaled, "png", outputStream);
        return outputStream.toByteArray();
    }

    private void setCellValue(Cell cell, String value, CellStyle wrapStyle) {
        cell.setCellValue(normalizeLineBreaks(value));
        cell.setCellStyle(wrapStyle);
    }

    private String normalizeLineBreaks(String text) {
        if (text == null) {
            return "";
        }
        return text.replace("\r\n", "\n").replace('\r', '\n');
    }

    private int countLines(String text) {
        String normalized = normalizeLineBreaks(text);
        if (normalized.isEmpty()) {
            return 1;
        }
        return normalized.split("\n", -1).length;
    }

    private String saveTestImageFile(String taskId, String base64Data) throws IOException {
        String[] dataParts = base64Data.split(",");
        byte[] imageBytes = Base64.decodeBase64(dataParts.length > 1 ? dataParts[1] : dataParts[0]);
        String fileFolder = getBasePath() + File.separator + "images" + File.separator + taskId;
        File folder = new File(fileFolder);
        if (!folder.exists()) {
            folder.mkdirs();
        }

        File imageFile = new File(fileFolder + File.separator + "test.png");
        try (FileOutputStream fos = new FileOutputStream(imageFile)) {
            fos.write(imageBytes);
        }
        return "/resources/wbs/images/" + taskId + "/test.png";
    }

    private String saveWorkImageFile(String taskId, String base64Data) throws IOException {
        String[] dataParts = base64Data.split(",");
        byte[] imageBytes = Base64.decodeBase64(dataParts.length > 1 ? dataParts[1] : dataParts[0]);
        String fileFolder = getBasePath() + File.separator + "images" + File.separator + taskId;
        File folder = new File(fileFolder);
        if (!folder.exists()) {
            folder.mkdirs();
        }

        File imageFile = new File(fileFolder + File.separator + "work.png");
        try (FileOutputStream fos = new FileOutputStream(imageFile)) {
            fos.write(imageBytes);
        }
        return "/resources/wbs/images/" + taskId + "/work.png";
    }

    private String getCellString(Cell cell) {
        if (cell == null) {
            return "";
        }
        if (cell.getCellType() == CellType.NUMERIC && DateUtil.isCellDateFormatted(cell)) {
            return new SimpleDateFormat("yyyy-MM-dd").format(cell.getDateCellValue());
        }
        if (cell.getCellType() == CellType.NUMERIC) {
            double val = cell.getNumericCellValue();
            if (val == Math.floor(val)) {
                return String.valueOf((long) val);
            }
            return String.valueOf(val);
        }
        if (cell.getCellType() == CellType.STRING) {
            return cell.getStringCellValue().trim();
        }
        if (cell.getCellType() == CellType.BOOLEAN) {
            return String.valueOf(cell.getBooleanCellValue());
        }
        if (cell.getCellType() == CellType.FORMULA) {
            try {
                return cell.getStringCellValue().trim();
            } catch (Exception e) {
                return String.valueOf(cell.getNumericCellValue());
            }
        }
        return "";
    }

    private String toStatusLabel(String status) {
        if ("IN_PROGRESS".equals(status)) {
            return "개발 중";
        }
        if ("DONE".equals(status)) {
            return "개발 완료";
        }
        return "개발 전";
    }
}
