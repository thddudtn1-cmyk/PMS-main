package com.example.demo;


public class BugReportVO {
    private String reporterName;
    private String role;
    private String comment;
    private String imageData; // 프론트에서 넘어오는 Base64 캡처 데이터
	public String getReporterName() {
		return reporterName;
	}
	public void setReporterName(String reporterName) {
		this.reporterName = reporterName;
	}
	public String getRole() {
		return role;
	}
	public void setRole(String role) {
		this.role = role;
	}
	public String getComment() {
		return comment;
	}
	public void setComment(String comment) {
		this.comment = comment;
	}
	public String getImageData() {
		return imageData;
	}
	public void setImageData(String imageData) {
		this.imageData = imageData;
	}
	@Override
	public String toString() {
		return "BugReportVO [reporterName=" + reporterName + ", role=" + role + ", comment=" + comment + ", imageData="
				+ imageData + "]";
	}
    
    
    
    // Getter, Setter, toString (생략)
}