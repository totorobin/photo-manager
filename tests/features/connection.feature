Feature: FTP Connection Setup

  Background:
    Given the app is open at "/"

  Scenario: Successful connection with valid credentials
    When I fill in the FTP connection form with valid credentials
    And I click "Connect"
    Then I should be redirected to the album list page
    And the connection badge should show "Connected"

  Scenario: Failed connection with wrong password
    When I fill in host "localhost", port "21", user "www-data", password "wrongpass", root "/var/www/html/photos"
    And I click "Connect"
    Then I should see an error message containing "FTP connection failed"
    And I should remain on the connection page

  Scenario: Connection persists after page reload
    Given I am connected to the FTP server
    When I reload the page
    Then I should be redirected to the album list page without entering credentials
