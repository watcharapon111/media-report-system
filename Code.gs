// ====== Google Apps Script - Code.gs (Phase 2) ======
const SHEET_ID = '1qdw0_VeX6Cuyh6MyBqGHxrgQ-rXTf1Dp93zFlBNxulM'; 
const DRIVE_FOLDER_ID = '158tWpqxfz7sSgFG7R1-pvwsNB5YNejkb'; 
const DATA_SHEET_NAME = 'Sheet1'; 
const USER_SHEET_NAME = 'Users'; 

function setupSheet() {
  const ss = SpreadsheetApp.openById(SHEET_ID);
  
  // 1. Setup Data Sheet
  let dataSheet = ss.getSheetByName(DATA_SHEET_NAME) || ss.getSheets()[0];
  if (dataSheet.getLastRow() === 0 || dataSheet.getRange(1, 1).getValue() === "") {
    // Added 'ID' at the beginning for unique deletion
    const headers = ['ID', 'Timestamp', 'Date', 'Teacher Name', 'Subject', 'Grade', 'Topic', 'Media Type', 'Media Name', 'File URL'];
    dataSheet.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight("bold").setBackground("#f3f3f3");
  }
  
  // 2. Setup Users Sheet
  let userSheet = ss.getSheetByName(USER_SHEET_NAME);
  if (!userSheet) {
    userSheet = ss.insertSheet(USER_SHEET_NAME);
    const userHeaders = ['Username', 'Password', 'Role', 'TeacherName'];
    userSheet.appendRow(userHeaders);
    userSheet.getRange(1, 1, 1, userHeaders.length).setFontWeight("bold").setBackground("#d9ead3");
    
    // Add default admin
    userSheet.appendRow(['admin', '123456', 'Admin', 'ผู้ดูแลระบบ']);
  }
  
  DriveApp.getFolderById(DRIVE_FOLDER_ID);
}

function doGet(e) {
  const action = e.parameter.action;
  const ss = SpreadsheetApp.openById(SHEET_ID);
  
  if (action === 'getData') {
    const sheet = ss.getSheetByName(DATA_SHEET_NAME) || ss.getSheets()[0];
    const data = sheet.getDataRange().getValues();
    const result = [];
    
    // Check if it's the old format (no ID column) or new format
    const headers = data[0] || [];
    const hasId = headers[0] === 'ID';
    
    for (let i = 1; i < data.length; i++) {
      if (!data[i][0] && !data[i][1] && !data[i][2]) continue;
      
      if (hasId) {
        result.push({
          id: data[i][0],
          timestamp: data[i][1],
          date: data[i][2],
          teacherName: data[i][3],
          subject: data[i][4],
          grade: data[i][5],
          topic: data[i][6],
          mediaType: data[i][7],
          mediaName: data[i][8],
          fileUrl: data[i][9]
        });
      } else {
        // Fallback for old data without ID
        result.push({
          id: data[i][0], // Will use timestamp as ID fallback
          timestamp: data[i][0],
          date: data[i][1],
          teacherName: data[i][2],
          subject: data[i][3],
          grade: data[i][4],
          topic: data[i][5],
          mediaType: data[i][6],
          mediaName: data[i][7],
          fileUrl: data[i][8]
        });
      }
    }
    return ContentService.createTextOutput(JSON.stringify({ status: 'success', data: result.reverse() })).setMimeType(ContentService.MimeType.JSON);
  }
  
  if (action === 'getUsers') {
    const userSheet = ss.getSheetByName(USER_SHEET_NAME);
    const data = userSheet.getDataRange().getValues();
    const result = [];
    for (let i = 1; i < data.length; i++) {
      if (!data[i][0]) continue;
      result.push({
        username: data[i][0],
        password: data[i][1], // Plain text as requested
        role: data[i][2],
        teacherName: data[i][3]
      });
    }
    return ContentService.createTextOutput(JSON.stringify({ status: 'success', data: result })).setMimeType(ContentService.MimeType.JSON);
  }
  
  if (action === 'login') {
    const username = e.parameter.username;
    const password = e.parameter.password;
    const userSheet = ss.getSheetByName(USER_SHEET_NAME);
    const data = userSheet.getDataRange().getValues();
    
    for (let i = 1; i < data.length; i++) {
      if (String(data[i][0]) === username && String(data[i][1]) === password) {
        return ContentService.createTextOutput(JSON.stringify({
          status: 'success',
          role: data[i][2],
          teacherName: data[i][3]
        })).setMimeType(ContentService.MimeType.JSON);
      }
    }
    return ContentService.createTextOutput(JSON.stringify({ status: 'error', message: 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง' })).setMimeType(ContentService.MimeType.JSON);
  }
  
  return ContentService.createTextOutput("Media Reporting System API (Phase 2) is running.");
}

function doPost(e) {
  try {
    const requestData = JSON.parse(e.postData.contents);
    const action = requestData.action;
    const ss = SpreadsheetApp.openById(SHEET_ID);

    if (action === 'addData') {
      let fileUrl = '';
      if (requestData.fileData && requestData.fileName) {
        const folder = DriveApp.getFolderById(DRIVE_FOLDER_ID);
        const blob = Utilities.newBlob(Utilities.base64Decode(requestData.fileData), requestData.mimeType, requestData.fileName);
        const file = folder.createFile(blob);
        try { file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (e) {}
        fileUrl = file.getUrl();
      }
      
      const sheet = ss.getSheetByName(DATA_SHEET_NAME) || ss.getSheets()[0];
      const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
      const hasId = headers[0] === 'ID';
      
      const timestamp = new Date();
      const uniqueId = Utilities.getUuid(); // Create a unique ID
      
      let rowData = [];
      if (hasId) {
        rowData = [
          uniqueId,
          timestamp,
          requestData.date || "-",
          requestData.teacherName || "-",
          requestData.subject || "-",
          requestData.grade || "-",
          requestData.topic || "-",
          requestData.mediaType || "-",
          requestData.mediaName || "-",
          fileUrl || "-"
        ];
      } else {
        // Fallback for old schema
        rowData = [
          timestamp,
          requestData.date || "-",
          requestData.teacherName || "-",
          requestData.subject || "-",
          requestData.grade || "-",
          requestData.topic || "-",
          requestData.mediaType || "-",
          requestData.mediaName || "-",
          fileUrl || "-"
        ];
      }
      
      sheet.insertRowAfter(1);
      sheet.getRange(2, 1, 1, rowData.length).setValues([rowData]);
      
      return ContentService.createTextOutput(JSON.stringify({ status: 'success' })).setMimeType(ContentService.MimeType.JSON);
    }
    
    if (action === 'deleteData') {
      const targetId = requestData.id;
      const sheet = ss.getSheetByName(DATA_SHEET_NAME) || ss.getSheets()[0];
      const data = sheet.getDataRange().getValues();
      const hasId = data[0][0] === 'ID';
      
      let rowToDelete = -1;
      for (let i = 1; i < data.length; i++) {
        let match = false;
        if (hasId) {
          match = (String(data[i][0]) === String(targetId));
        } else {
          // Fallback timestamp comparison (Date objects vs ISO strings)
          let cellTime = new Date(data[i][0]).getTime();
          let targetTime = new Date(targetId).getTime();
          match = (cellTime === targetTime) || (String(data[i][0]) === String(targetId));
        }
        
        if (match) {
          rowToDelete = i + 1; // Array is 0-indexed, sheet is 1-indexed
          break;
        }
      }
      
      if (rowToDelete !== -1) {
        sheet.deleteRow(rowToDelete);
        return ContentService.createTextOutput(JSON.stringify({ status: 'success' })).setMimeType(ContentService.MimeType.JSON);
      } else {
        return ContentService.createTextOutput(JSON.stringify({ status: 'error', message: 'ไม่พบข้อมูลที่ต้องการลบ' })).setMimeType(ContentService.MimeType.JSON);
      }
    }
    
    if (action === 'saveUser') {
      const userSheet = ss.getSheetByName(USER_SHEET_NAME);
      const data = userSheet.getDataRange().getValues();
      let rowIndex = -1;
      
      // Check if editing existing user
      if (requestData.oldUsername) {
        for (let i = 1; i < data.length; i++) {
          if (data[i][0] === requestData.oldUsername) {
            rowIndex = i + 1;
            break;
          }
        }
      } else {
        // Check for duplicate username on new user
        for (let i = 1; i < data.length; i++) {
          if (data[i][0] === requestData.username) {
            return ContentService.createTextOutput(JSON.stringify({ status: 'error', message: 'มีชื่อผู้ใช้งานนี้อยู่ในระบบแล้ว' })).setMimeType(ContentService.MimeType.JSON);
          }
        }
      }
      
      const rowData = [requestData.username, requestData.password, requestData.role, requestData.teacherName];
      if (rowIndex !== -1) {
        userSheet.getRange(rowIndex, 1, 1, 4).setValues([rowData]); // Update
      } else {
        userSheet.appendRow(rowData); // Add new
      }
      return ContentService.createTextOutput(JSON.stringify({ status: 'success' })).setMimeType(ContentService.MimeType.JSON);
    }
    
    if (action === 'deleteUser') {
      const userSheet = ss.getSheetByName(USER_SHEET_NAME);
      const data = userSheet.getDataRange().getValues();
      let rowIndex = -1;
      
      for (let i = 1; i < data.length; i++) {
        if (data[i][0] === requestData.username) {
          rowIndex = i + 1;
          break;
        }
      }
      
      if (rowIndex !== -1) {
        userSheet.deleteRow(rowIndex);
        return ContentService.createTextOutput(JSON.stringify({ status: 'success' })).setMimeType(ContentService.MimeType.JSON);
      } else {
        return ContentService.createTextOutput(JSON.stringify({ status: 'error', message: 'ไม่พบบัญชีผู้ใช้นี้' })).setMimeType(ContentService.MimeType.JSON);
      }
    }

  } catch (error) {
    return ContentService.createTextOutput(JSON.stringify({ status: 'error', message: error.toString() })).setMimeType(ContentService.MimeType.JSON);
  }
}
