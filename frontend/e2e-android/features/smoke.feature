Feature: Android smoke test

  Scenario: Connect, list albums and upload a photo
    Given the Android app is started
    When I connect to the FTP server from the emulator
    Then I should see album "demo_1"
    When I upload a test photo to album "demo_2"
    Then the uploaded photo should exist on the FTP server with a non-zero size
