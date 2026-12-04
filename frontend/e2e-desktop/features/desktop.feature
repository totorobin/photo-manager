Feature: Desktop application against a real FTP server

  Background:
    Given the desktop app is started

  Scenario: Connect with valid credentials
    When I connect with the valid FTP credentials
    Then I should see album "demo_1"

  Scenario: A wrong password is refused
    When I connect with password "wrongpass"
    Then I should see the error "FTP login failed"

  Scenario: Edit the album info and restore it
    Given I am connected to the FTP server
    When I open album "demo_1"
    And I change the album title to "Demo 1 (test)"
    And I save the album info
    Then I should see the save confirmation
    When I change the album title to "Demo 1"
    And I save the album info
    Then I should see the save confirmation

  Scenario: Create an album
    Given I am connected to the FTP server
    When I create an album named "e2e-created-album" with title "Created by E2E"
    Then I should see album "e2e-created-album"

  Scenario: Upload a photo and delete it
    Given I am connected to the FTP server
    When I upload the test photo to album "demo_2"
    Then the photo should be listed in the album
    When I delete the test photo
    Then the photo should not be listed in the album
